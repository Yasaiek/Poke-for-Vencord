"""
Zaczepki — generator głosów (Kokoro TTS + efekty ffmpeg).

Każdy język ma JEDEN tekst („Hej, obudź się!”). Każdy styl to inny głos Kokoro (np. szepczący af_nicole
dla „uwodzicielskiej pani”), dopieszczony efektami (obniżenie, pogłos, megafon…). Tekst się nie zmienia.

Wynik:  ../voices/<język>_<styl>.ogg  (Opus, mono)  +  ../voices.ts  (importy do wtyczki)
        --strona <folder>  → dodatkowo <folder>/voices/*.mp3 dla strony

Użycie (raz):
    py -m pip install kokoro-onnx soundfile
    py generate_voices.py                       # wszystko (model pobierze się sam do tools/model, ~340 MB)
    py generate_voices.py pl en                 # tylko wybrane języki
    py generate_voices.py --strona C:\\...\\docs
"""

import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

import soundfile as sf
from kokoro_onnx import Kokoro

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

TU = os.path.dirname(os.path.abspath(__file__))
WYJSCIE = os.path.join(TU, "..", "voices")
GLOSY_TS = os.path.join(TU, "..", "voices.ts")
MODEL = os.path.join(TU, "model")
MODEL_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
FFMPEG = shutil.which("ffmpeg")

# jeden tekst na język (kod języka dla espeak, który robi wymowę)
TEKST = {
    "pl": ("pl", "Hej, obudź się!"),
    "en": ("en-us", "Hey, wake up!"),
    "de": ("de", "Hey, wach auf!"),
    "es": ("es", "¡Oye, despierta!"),
    "fr": ("fr-fr", "Hé, réveille-toi !"),
    "uk": ("uk", "Гей, прокинься!"),
    "ja": ("ja", "ねえ、おきて！"),  # hiragana: espeak źle czyta kanji
}

# Wymowa podana wprost (IPA), gdy espeak + Kokoro psują końcówkę.
# Polski: „się” z ɕ dawało urwane piknięcia zamiast samogłoski, z ʃ i długim ɛː jest czysto.
FONETYKA = {
    "pl": "hˈɛj, ˈɔbutʃ ʃˈɛː!",
}

# Bez przesuwania wysokości (to robiło „syntezator”): charakter dają same głosy Kokoro i ich mieszanki.
CIEPLO = "equalizer=f=220:t=q:w=1:g=2.5,lowpass=f=10000,aecho=0.9:0.5:28|47:0.12|0.07"   # blisko mikrofonu, mały pokój
CZYSTO = "highpass=f=80,equalizer=f=3200:t=q:w=1:g=1.5"
# styl → (głosy Kokoro {nazwa: waga}, tempo mowy, efekt)
STYLE = {
    "woman": ({"af_bella": 1}, 1.05, CZYSTO),
    "man": ({"am_michael": 1}, 1.05, CZYSTO),
    # „mamuśka”: szept af_nicole + dojrzała bf_emma, powoli i ciepło
    "woman2": ({"af_nicole": 0.6, "bf_emma": 0.4}, 0.88, CIEPLO),
}

# przycięcie ciszy tylko na początku i końcu
OBCIECIE = (
    "silenceremove=start_periods=1:start_threshold=-45dB,"
    "areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
)


def ffmpeg(args):
    r = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr)


def model() -> Kokoro:
    os.makedirs(MODEL, exist_ok=True)
    for f in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
        p = os.path.join(MODEL, f)
        if not os.path.exists(p):
            print(f"Pobieram {f}…")
            urllib.request.urlretrieve(MODEL_URL + f, p)
    return Kokoro(os.path.join(MODEL, "kokoro-v1.0.onnx"), os.path.join(MODEL, "voices-v1.0.bin"))


def szczyt(plik: str, filtr: str) -> float:
    """Najgłośniejszy punkt (dB) po filtrach — do wyrównania głośności bez podbijania cichych końcówek."""
    r = subprocess.run([FFMPEG, "-hide_banner", "-i", plik, "-af", f"{filtr},volumedetect", "-f", "null", "-"],
                       capture_output=True, text=True)
    for linia in r.stderr.splitlines():
        if "max_volume:" in linia:
            return float(linia.split("max_volume:")[1].split("dB")[0])
    return 0.0


def zapisz(wav: str, filtr: str, ogg: str, mp3: str | None):
    baza = f"{OBCIECIE},{filtr}"
    zysk = -1.0 - szczyt(wav, baza)  # szczyt na -1 dBFS (zwykłe wzmocnienie, bez kompresji końcówek)
    chain = f"{baza},volume={zysk:.2f}dB,afade=t=in:d=0.005,areverse,afade=t=in:d=0.06,areverse"
    ffmpeg(["-i", wav, "-af", chain, "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", ogg])
    if mp3:
        ffmpeg(["-i", ogg, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", mp3])


def dzwonek(ogg: str, mp3: str | None):
    ffmpeg([
        "-f", "lavfi", "-i", "sine=f=1318:d=0.16", "-f", "lavfi", "-i", "sine=f=988:d=0.42",
        "-filter_complex", "[0]afade=t=out:st=0.04:d=0.12[a];[1]afade=t=out:st=0.04:d=0.38[b];[a][b]concat=n=2:v=0:a=1,volume=0.6",
        "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", ogg,
    ])
    if mp3:
        ffmpeg(["-i", ogg, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", mp3])


def main():
    if not FFMPEG:
        sys.exit("Brak ffmpeg w PATH (winget install ffmpeg)")
    args = sys.argv[1:]
    strona = None
    if "--strona" in args:
        i = args.index("--strona")
        strona = os.path.join(args[i + 1], "voices")
        del args[i:i + 2]
        os.makedirs(strona, exist_ok=True)
    jezyki = [a for a in args if a in TEKST] or list(TEKST)
    os.makedirs(WYJSCIE, exist_ok=True)
    mp3 = lambda n: os.path.join(strona, n + ".mp3") if strona else None

    k = model()
    with tempfile.TemporaryDirectory() as tmp:
        for j in jezyki:
            espeak, tekst = TEKST[j]
            for styl, (glosy, tempo, filtr) in STYLE.items():
                # mieszanka głosów: średnia ważona wektorów stylu Kokoro
                glos = sum(k.get_voice_style(n) * w for n, w in glosy.items()) / sum(glosy.values())
                if j in FONETYKA:
                    audio, sr = k.create(FONETYKA[j], voice=glos, speed=tempo, is_phonemes=True)
                else:
                    audio, sr = k.create(tekst, voice=glos, speed=tempo, lang=espeak)
                wav = os.path.join(tmp, f"{j}_{styl}.wav")
                sf.write(wav, audio, sr)
                zapisz(wav, filtr, os.path.join(WYJSCIE, f"{j}_{styl}.ogg"), mp3(f"{j}_{styl}"))
                print(f"OK {j}_{styl:<10} {'+'.join(glosy)}  „{tekst}”")

    dzwonek(os.path.join(WYJSCIE, "dzwonek.ogg"), mp3("chime"))

    dozwolone = {f"{j}_{s}" for j in TEKST for s in STYLE} | {"chime"}
    for folder, ext in ((WYJSCIE, ".ogg"), (strona, ".mp3")):
        if folder:
            for f in os.listdir(folder):
                if f.endswith(ext) and f[:-len(ext)] not in dozwolone:
                    os.remove(os.path.join(folder, f))

    pliki = sorted(f[:-4] for f in os.listdir(WYJSCIE) if f.endswith(".ogg"))
    linie = ["// Wygenerowane przez tools/generate_voices.py — nie edytuj ręcznie.", ""]
    linie += [f'import {p} from "file://voices/{p}.ogg?base64";' for p in pliki]
    linie += ["", "export const GLOSY: Record<string, string> = {"] + [f"    {p}," for p in pliki] + ["};", ""]
    with open(GLOSY_TS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(linie))
    print(f"\nZapisano {len(pliki)} plików + glosy.ts")


main()
