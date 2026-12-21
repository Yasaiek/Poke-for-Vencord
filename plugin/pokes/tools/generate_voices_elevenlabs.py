"""
Poke — głosy z ElevenLabs („Hej, obudź się!” w 7 językach, 3 głosy + japońska anime dziewczyna).

    py tools/generate_voices_elevenlabs.py                 wszystko oprócz woman2 (ma starszy głos)
    py tools/generate_voices_elevenlabs.py pl woman        tylko wybrane języki / głosy
    py tools/generate_voices_elevenlabs.py --glos man=ID   inny głos z biblioteki ElevenLabs
    py tools/generate_voices_elevenlabs.py --model eleven_multilingual_v2
    py tools/generate_voices_elevenlabs.py --wszystkie     każdy głos z konta w każdym języku → tools/elevenlabs_all/
                                                           (strona do odsłuchu: tools/elevenlabs_all/index.html)

Klucz API: zmienna ELEVENLABS_API_KEY albo skrypt zapyta (wpisywanie jest niewidoczne). Klucz nigdzie
nie jest zapisywany i idzie tylko do api.elevenlabs.io.

Wynik: ../voices/<język>_<styl>.ogg + ../voices.ts + Dokumenty/Poke/docs/voices/*.mp3 (strona).
Stare pliki trafiają najpierw do tools/old_voices/<data>/.
Darmowy plan ElevenLabs: trzeba podać źródło (elevenlabs.io) i nie używać komercyjnie.
"""

import getpass
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")
TU = os.path.dirname(os.path.abspath(__file__))
WTYCZKA = os.path.normpath(os.path.join(TU, ".."))
WYJSCIE = os.path.join(WTYCZKA, "voices")
GLOSY_TS = os.path.join(WTYCZKA, "voices.ts")
STRONA = os.path.join(os.path.expanduser("~"), "Documents", "Poke", "docs", "voices")
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
API = "https://api.elevenlabs.io/v1"

TEKST = {
    "pl": "Hej, obudź się!",
    "en": "Hey, wake up!",
    "de": "Hey, wach auf!",
    "es": "¡Oye, despierta!",
    "fr": "Hé, réveille-toi !",
    "uk": "Гей, прокинься!",
    "ja": "ねえ、起きて！",
}

# gotowe głosy ElevenLabs (są na każdym koncie); podmień przez --glos styl=ID, np. na głos z biblioteki
GLOSY = {
    "woman": ("pFZP5JQG7iQjIQuC4Bku", "Lily"),
    "woman2": ("XrExE9yKIg1WjnnlVkGX", "Matilda"),
    "man": ("TX3LPaxmHKxFdv7VOQHJ", "Liam"),
    "anime": ("cgSgspJ2msm6clMCkdW9", "Jessica"),   # tylko po japońsku → ja_anime
}
# trochę więcej emocji niż domyślnie — to ma budzić, a nie czytać wiadomości
USTAWIENIA = {
    "woman": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True},
    "woman2": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.25, "use_speaker_boost": True},
    "man": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True},
    "anime": {"stability": 0.3, "similarity_boost": 0.75, "style": 0.6, "use_speaker_boost": True},
}
ANIME_TAG = "[excited] "   # tylko eleven_v3 rozumie znaczniki; inne modele by je przeczytały

OBCIECIE = (
    "silenceremove=start_periods=1:start_threshold=-42dB,"
    "areverse,silenceremove=start_periods=1:start_threshold=-42dB,areverse"
)


def ff(args):
    r = subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr)


CEL_LUFS = -20.0   # ElevenLabs oddaje mocno ściśnięte nagrania: równamy głośność odczuwalną, nie szczyt


def glosnosc(plik):
    """(głośność odczuwalna w LUFS, szczyt w dB) po przycięciu ciszy."""
    r = subprocess.run([FFMPEG, "-hide_banner", "-i", plik, "-af", f"{OBCIECIE},ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    e = r.stderr[r.stderr.rfind("Summary:"):]
    lufs = float(e.split("I:")[1].split("LUFS")[0])
    szczyt = float(e.split("Peak:")[1].split("dBFS")[0])
    return lufs, szczyt


def zapisz(zrodlo, ogg, mp3):
    """Przycięta cisza, wszystkie głosy równo na -20 LUFS (szczyt najwyżej -1 dB), łagodne wejście/wyjście."""
    lufs, szczyt = glosnosc(zrodlo)
    zysk = min(CEL_LUFS - lufs, -1 - szczyt)
    chain = f"{OBCIECIE},highpass=f=70,volume={zysk:.2f}dB,afade=t=in:d=0.005,areverse,afade=t=in:d=0.07,areverse"
    ff(["-i", zrodlo, "-af", chain, "-ac", "1", "-ar", "48000", "-c:a", "libopus", "-b:a", "48k", ogg])
    if mp3:
        ff(["-i", ogg, "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "96k", mp3])


def zapytanie(klucz, sciezka, dane=None):
    req = urllib.request.Request(API + sciezka, data=json.dumps(dane).encode() if dane is not None else None,
                                 headers={"xi-api-key": klucz, "Content-Type": "application/json", "Accept": "*/*"},
                                 method="POST" if dane is not None else "GET")
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def probki(klucz, model, dostepne, jezyki):
    """Każdy głos z konta w każdym języku, do wybrania — nic we wtyczce się nie zmienia."""
    import html
    cel = os.path.join(TU, "elevenlabs_all")
    os.makedirs(cel, exist_ok=True)
    glosy = sorted(dostepne.items(), key=lambda x: x[1])
    print(f"Model {model}: {len(glosy)} głosów × {len(jezyki)} języków, ok. {len(glosy) * sum(len(TEKST[j]) for j in jezyki)} znaków.\n")
    wiersze = []
    with tempfile.TemporaryDirectory() as tmp:
        for vid, nazwa in glosy:
            slug = nazwa.split(" ")[0].split("-")[0].strip().lower()
            komorki = []
            for j in jezyki:
                plik, ogg, mp3 = os.path.join(tmp, "a.mp3"), os.path.join(cel, f"{slug}_{j}.ogg"), os.path.join(cel, f"{slug}_{j}.mp3")
                dane = {"text": TEKST[j], "model_id": model, "language_code": j,
                        "voice_settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True}}
                try:
                    audio = zapytanie(klucz, f"/text-to-speech/{vid}?output_format=mp3_44100_128", dane)
                except urllib.error.HTTPError as e:
                    print(f"BŁĄD {slug}_{j}: {e.code} {e.read()[:200].decode(errors='replace')}")
                    komorki.append("<td>—</td>")
                    continue
                with open(plik, "wb") as f:
                    f.write(audio)
                zapisz(plik, ogg, mp3)
                komorki.append(f'<td><button onclick="new Audio(\'{slug}_{j}.mp3\').play()">▶</button></td>')
            wiersze.append(f"<tr><th>{html.escape(nazwa)}<small>{vid}</small></th>{''.join(komorki)}</tr>")
            print(f"OK {nazwa}")
    naglowek = "".join(f"<th>{j}</th>" for j in jezyki)
    with open(os.path.join(cel, "index.html"), "w", encoding="utf-8") as f:
        f.write(f"""<!doctype html><meta charset="utf-8"><title>Głosy ElevenLabs</title>
<style>body{{background:#111216;color:#eef0f6;font:15px system-ui;padding:24px}}table{{border-collapse:collapse}}
th,td{{padding:6px 10px;border-bottom:1px solid #2a2b33;text-align:left}}th small{{display:block;color:#777;font-weight:400;font-size:11px}}
button{{background:#ff6a3d;border:0;color:#fff;border-radius:8px;padding:5px 12px;font-size:14px;cursor:pointer}}</style>
<h2>„Hej, obudź się!” — wszystkie głosy ElevenLabs</h2><table><tr><th>Głos</th>{naglowek}</tr>{''.join(wiersze)}</table>""")
    print(f"\nGotowe. Posłuchaj: {os.path.join(cel, 'index.html')} — i napisz w czacie, które głosy brać.")


def main():
    args = sys.argv[1:]
    model = "eleven_v3"
    if "--model" in args:
        i = args.index("--model")
        model = args[i + 1]
        del args[i:i + 2]
    while "--glos" in args:
        i = args.index("--glos")
        styl, _, vid = args[i + 1].partition("=")
        if styl not in GLOSY or not vid:
            sys.exit(f"--glos: podaj styl=ID, styl jeden z {', '.join(GLOSY)}")
        GLOSY[styl] = (vid, vid)
        del args[i:i + 2]
    wszystkie = "--wszystkie" in args
    args = [a for a in args if a != "--wszystkie"]
    jezyki = [a for a in args if a in TEKST] or list(TEKST)
    # woman2 zostaje przy starszym głosie (Chatterbox/Kokoro); tutaj powstaje tylko, gdy podasz ją wprost
    style = [a for a in args if a in GLOSY] or [s for s in GLOSY if s != "woman2"]

    klucz = os.environ.get("ELEVENLABS_API_KEY") or getpass.getpass("Klucz API ElevenLabs (wpisywanie jest niewidoczne): ").strip()
    if not klucz:
        sys.exit("Brak klucza.")

    # czy te głosy są na tym koncie
    try:
        dostepne = {v["voice_id"]: v["name"] for v in json.loads(zapytanie(klucz, "/voices"))["voices"]}
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs odrzucił klucz ({e.code}). Sprawdź, czy klucz ma uprawnienie do Text to Speech i Voices.")
    if wszystkie:
        return probki(klucz, model, dostepne, jezyki)
    brak = [s for s in style if GLOSY[s][0] not in dostepne]
    if brak:
        print("Tych głosów nie ma na koncie:", ", ".join(f"{s} ({GLOSY[s][1]})" for s in brak))
        print("Dostępne głosy:\n  " + "\n  ".join(f"{n}: {i}" for i, n in sorted(dostepne.items(), key=lambda x: x[1])))
        sys.exit("Wybierz inne przez --glos styl=ID i uruchom jeszcze raz.")

    zadania = [(j, s) for j in jezyki for s in style if s != "anime"]
    if "anime" in style and "ja" in jezyki:
        zadania.append(("ja", "anime"))
    znaki = sum(len(TEKST[j]) + (len(ANIME_TAG) if s == "anime" and model == "eleven_v3" else 0) for j, s in zadania)
    print(f"Model {model}, {len(zadania)} nagrań, ok. {znaki} znaków z limitu konta.\n")

    # kopia obecnych głosów, zanim cokolwiek nadpiszemy
    kopia = os.path.join(TU, "old_voices", time.strftime("%Y-%m-%d_%H-%M-%S"))
    os.makedirs(kopia, exist_ok=True)
    for j, s in zadania:
        nazwa = f"{j}_{s}.ogg"
        if os.path.exists(os.path.join(WYJSCIE, nazwa)):
            shutil.copy2(os.path.join(WYJSCIE, nazwa), os.path.join(kopia, nazwa))
    print(f"Kopia starych głosów: {kopia}\n")

    os.makedirs(WYJSCIE, exist_ok=True)
    strona = STRONA if os.path.isdir(os.path.dirname(STRONA)) else None
    if strona:
        os.makedirs(strona, exist_ok=True)
    bledy = 0
    with tempfile.TemporaryDirectory() as tmp:
        for j, s in zadania:
            vid, nazwa = GLOSY[s]
            tekst = (ANIME_TAG if s == "anime" and model == "eleven_v3" else "") + TEKST[j]
            dane = {"text": tekst, "model_id": model, "language_code": j, "voice_settings": USTAWIENIA[s]}
            plik = os.path.join(tmp, f"{j}_{s}.mp3")
            try:
                audio = zapytanie(klucz, f"/text-to-speech/{vid}?output_format=mp3_44100_128", dane)
            except urllib.error.HTTPError as e:
                if e.code == 400 and "language_code" in dane:  # model bez wyboru języka: sam rozpozna z tekstu
                    del dane["language_code"]
                    audio = zapytanie(klucz, f"/text-to-speech/{vid}?output_format=mp3_44100_128", dane)
                else:
                    print(f"BŁĄD {j}_{s}: {e.code} {e.read()[:300].decode(errors='replace')}")
                    bledy += 1
                    continue
            with open(plik, "wb") as f:
                f.write(audio)
            cel = "ja_anime" if s == "anime" else f"{j}_{s}"
            zapisz(plik, os.path.join(WYJSCIE, cel + ".ogg"), os.path.join(strona, cel + ".mp3") if strona else None)
            print(f"OK {cel:<10} ({nazwa})")

    pliki = sorted(f[:-4] for f in os.listdir(WYJSCIE) if f.endswith(".ogg"))
    linie = ["// Wygenerowane przez tools/generate_voices*.py — nie edytuj ręcznie.", ""]
    linie += [f'import {p} from "file://voices/{p}.ogg?base64";' for p in pliki]
    linie += ["", "export const GLOSY: Record<string, string> = {"] + [f"    {p}," for p in pliki] + ["};", ""]
    with open(GLOSY_TS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(linie))
    print(f"\nGotowe: {len(zadania) - bledy} nagrań" + (f", błędy: {bledy}" if bledy else "") + ". Napisz w czacie, że gotowe.")


main()
