"""
Zaczepki — głosy z Chatterbox Multilingual (mówi natywnie po polsku, bez seplenienia).

Barwę każdego stylu Chatterbox przejmuje z próbki w  references/<styl>.wav  (zrobione Kokoro:
mamuśka = szept af_nicole), a mówi już poprawnie w danym języku. Wzór słodkiej to polskie zdanie
powiedziane przez Chatterbox głosem af_bella i podniesione o 4 półtony (rubberband, z zachowaniem barwy).
Ukraińskiego Chatterbox nie zna — te pliki zostają z generate_voices.py (Kokoro).

Wynik:  ../voices/<język>_<styl>.ogg  +  ../voices.ts   (--strona <folder> → też <folder>/voices/*.mp3)

Wymaga Pythona 3.11 i karty NVIDIA:
    py -3.11 -m venv cb && cb\\Scripts\\pip install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cu124
    cb\\Scripts\\pip install chatterbox-tts
    cb\\Scripts\\python generate_voices_chatterbox.py [pl en …] [--strona C:\\…\\docs]
"""

import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np
import torch
import torchaudio as ta
from chatterbox.mtl_tts import ChatterboxMultilingualTTS

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

TU = os.path.dirname(os.path.abspath(__file__))
WZORY = os.path.join(TU, "references")
WYJSCIE = os.path.join(TU, "..", "voices")
GLOSY_TS = os.path.join(TU, "..", "voices.ts")
FFMPEG = shutil.which("ffmpeg")

TEKST = {
    "pl": "Hej, obudź się!",
    "en": "Hey, wake up!",
    "de": "Hey, wach auf!",
    "es": "¡Oye, despierta!",
    "fr": "Hé, réveille-toi !",   # uwaga: Chatterbox lubi tu coś dopowiedzieć — sprawdź długość (ok. 1 s)
    "ja": "ねえ、起きて！",
}

# styl → (emocje 0..1, cfg: niżej = spokojniej i wolniej, temperatura)
STYLE = {
    "woman": (0.65, 0.5, 0.7),
    "man": (0.65, 0.5, 0.7),
    "woman2": (0.35, 0.3, 0.6),
}
PODEJSCIA = int(os.environ.get("PODEJSCIA", 3))   # Chatterbox bywa losowy przy krótkich frazach: kilka prób, bierzemy najlepszą

OBCIECIE = (
    "silenceremove=start_periods=1:start_threshold=-42dB,"
    "areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse"
)


def ff(args):
    r = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr)


def info(plik):
    """(długość po przycięciu ciszy, szczyt dB, najdłuższa cisza w środku)"""
    r = subprocess.run([FFMPEG, "-hide_banner", "-i", plik, "-af",
                        f"{OBCIECIE},silencedetect=n=-40dB:d=0.12,volumedetect,astats=metadata=0",
                        "-f", "null", "-"], capture_output=True, text=True)
    e = r.stderr
    peak = float(e.split("max_volume:")[1].split("dB")[0])
    przerwy = [float(l.split("silence_duration:")[1]) for l in e.splitlines() if "silence_duration:" in l]
    dl = 0.0
    for l in e.splitlines():
        if "time=" in l:
            t = l.split("time=")[1].split()[0]
            h, m, s = t.split(":")
            dl = int(h) * 3600 + int(m) * 60 + float(s)
    return dl, peak, max(przerwy, default=0.0)


def oczysc(a, sr):
    """Wycina śmieci, które Chatterbox dokleja po krótkiej frazie (szum, trzaski, pojedyncze „piki”),
    i skraca pauzy w środku do 0,15 s. Działa na głośności liczonej względem najgłośniejszego miejsca."""
    fr = int(sr * 0.02)
    n = len(a) // fr
    rms = np.sqrt(np.mean(a[:n * fr].reshape(n, fr) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms / rms.max())
    akt = db > -30
    seg, i = [], 0
    while i < n:
        if akt[i]:
            j = i
            while j < n and akt[j]:
                j += 1
            seg.append([i, j])
            i = j
        else:
            i += 1
    zl = []
    for s in seg:                       # sklej kawałki rozdzielone < 0,1 s (spółgłoski)
        if zl and s[0] - zl[-1][1] <= 5:
            zl[-1][1] = s[1]
        else:
            zl.append(s)
    while len(zl) > 1:                  # ogon po przerwie > 0,2 s: śmieć tylko, gdy cichy albo bardzo krótki
        p, k = zl[-1]                   # (wcześniej odcinało też ostatnie krótkie słowo, np. „się”)
        if p - zl[-2][1] > 10 and ((k - p) < 6 or db[p:k].max() < -18):
            zl.pop()
        else:
            break
    pad, out = int(0.03 * sr), []
    for idx, (p, k) in enumerate(zl):
        if idx:
            out.append(np.zeros(min((p - zl[idx - 1][1]) * fr, int(0.15 * sr)), dtype=a.dtype))
        out.append(a[max(0, p * fr - pad):min(len(a), k * fr + pad)])
    return np.concatenate(out)


def zapisz(wav, ogg, mp3):
    _, peak, _ = info(wav)
    chain = f"{OBCIECIE},highpass=f=70,volume={-1 - peak:.2f}dB,afade=t=in:d=0.005,areverse,afade=t=in:d=0.07,areverse"
    ff(["-i", wav, "-af", chain, "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", ogg])
    if mp3:
        ff(["-i", ogg, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", mp3])


def main():
    args = sys.argv[1:]
    strona = None
    if "--strona" in args:
        i = args.index("--strona")
        strona = os.path.join(args[i + 1], "voices")
        del args[i:i + 2]
        os.makedirs(strona, exist_ok=True)
    jezyki = [a for a in args if a in TEKST] or list(TEKST)
    style = [a for a in args if a in STYLE] or list(STYLE)

    dev = "cuda" if torch.cuda.is_available() else "cpu"
    model = ChatterboxMultilingualTTS.from_pretrained(device=dev)
    with tempfile.TemporaryDirectory() as tmp:
        for j in jezyki:
            for styl in style:
                ex, cfg, temp = STYLE[styl]
                kandydaci = []
                for n in range(PODEJSCIA):
                    torch.manual_seed(1000 + n)
                    wav = model.generate(TEKST[j], language_id=j, audio_prompt_path=os.path.join(WZORY, styl + ".wav"),
                                         exaggeration=ex, cfg_weight=cfg, temperature=temp)
                    p = os.path.join(tmp, f"{j}_{styl}_{n}.wav")
                    czyste = oczysc(wav.squeeze(0).cpu().numpy(), model.sr)
                    ta.save(p, torch.from_numpy(czyste).unsqueeze(0), model.sr)
                    kandydaci.append((len(czyste) / model.sr, p))
                # najkrótszy po czyszczeniu, ale nie urwany (min. 0,5 s)
                ok = [c for c in kandydaci if c[0] >= 0.5] or kandydaci
                dl, best = sorted(ok)[0]
                zapisz(best, os.path.join(WYJSCIE, f"{j}_{styl}.ogg"),
                       os.path.join(strona, f"{j}_{styl}.mp3") if strona else None)
                print(f"OK {j}_{styl:<10} {dl:.2f}s  (z {len(kandydaci)} podejść)")

    pliki = sorted(f[:-4] for f in os.listdir(WYJSCIE) if f.endswith(".ogg"))
    linie = ["// Wygenerowane przez tools/generate_voices*.py — nie edytuj ręcznie.", ""]
    linie += [f'import {p} from "file://voices/{p}.ogg?base64";' for p in pliki]
    linie += ["", "export const GLOSY: Record<string, string> = {"] + [f"    {p}," for p in pliki] + ["};", ""]
    with open(GLOSY_TS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(linie))
    print(f"\nZapisano {len(pliki)} plików + glosy.ts")


main()
