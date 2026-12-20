"""
Poke — pakowanie wydania.

  py tools/package_release.py [folder-repozytorium]      (domyślnie Dokumenty\\Poke)

Robi w repozytorium:
  plugin/pokes/…           pliki wtyczki (+ tools/ bez modeli)
  plugin/manifest.json     { version, files } — z tego korzysta autoaktualizacja i instalator
  docs/download/Poke-plugin.zip, docs/download/Poke-Setup.exe   — do pobrania ze strony (exe budowane z installer/ w Go)
Wersję bierze z  export const WERSJA = "x.y.z"  w index.tsx — podbij ją przed wydaniem.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import zipfile

TU = os.path.dirname(os.path.abspath(__file__))
WTYCZKA = os.path.normpath(os.path.join(TU, ".."))
REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser("~"), "Documents", "Poke")

PLIKI = ["index.tsx", "i18n.ts", "voices.ts", "native.ts", "style.css", "BUILD-AND-RESTART.cmd", "README.md"]
pliki = PLIKI + sorted("voices/" + f for f in os.listdir(os.path.join(WTYCZKA, "voices")) if f.endswith(".ogg"))

wersja = re.search(r'export const WERSJA = "([\d.]+)"', open(os.path.join(WTYCZKA, "index.tsx"), encoding="utf-8").read()).group(1)

cel = os.path.join(REPO, "plugin", "pokes")
shutil.rmtree(cel, ignore_errors=True)  # to jest kopia w repozytorium, nie folder w Vencordzie
for f in pliki:
    os.makedirs(os.path.dirname(os.path.join(cel, f)), exist_ok=True)
    shutil.copy2(os.path.join(WTYCZKA, f), os.path.join(cel, f))

with open(os.path.join(REPO, "plugin", "manifest.json"), "w", encoding="utf-8", newline="\n") as fh:
    json.dump({"version": wersja, "files": pliki}, fh, ensure_ascii=False, indent=2)

dl = os.path.join(REPO, "docs", "download")
os.makedirs(dl, exist_ok=True)
with zipfile.ZipFile(os.path.join(dl, "Poke-plugin.zip"), "w", zipfile.ZIP_DEFLATED) as z:
    for f in pliki:
        z.write(os.path.join(cel, f), "pokes/" + f)

# narzędzia do głosów też do repozytorium (skrypty + wzory), ale nie do manifestu/zipa — użytkownicy ich nie potrzebują
nz = os.path.join(cel, "tools")
os.makedirs(os.path.join(nz, "references"), exist_ok=True)
for f in os.listdir(TU):
    if f.endswith(".py"):
        shutil.copy2(os.path.join(TU, f), os.path.join(nz, f))
for f in os.listdir(os.path.join(TU, "references")):
    if f.endswith(".wav") and "stary" not in f:
        shutil.copy2(os.path.join(TU, "references", f), os.path.join(nz, "references", f))

# instalator: Poke-Setup.exe (Go, installer/) — wtyczka jest wbudowana w exe (installer/plugin/pokes, poza gitem)
wbud = os.path.join(REPO, "installer", "plugin", "pokes")
shutil.rmtree(os.path.join(REPO, "installer", "plugin"), ignore_errors=True)
for f in pliki:
    os.makedirs(os.path.dirname(os.path.join(wbud, f)), exist_ok=True)
    shutil.copy2(os.path.join(cel, f), os.path.join(wbud, f))
GO = os.environ.get("POKE_GO") or shutil.which("go") or os.path.join(os.environ.get("TEMP", ""), "claude", "s", "898983217047", "scratchpad", "go-dl", "go", "bin", "go.exe")
env = dict(os.environ, GOOS="windows", GOARCH="amd64", CGO_ENABLED="0")
exe = os.path.join(dl, "Poke-Setup.exe")
subprocess.run([GO, "vet", "./..."], cwd=os.path.join(REPO, "installer"), env=env, check=True)
subprocess.run([GO, "build", "-trimpath", "-ldflags", f"-H=windowsgui -s -w -X main.version={wersja}", "-o", exe, "."],
               cwd=os.path.join(REPO, "installer"), env=env, check=True)
print(f"Poke-Setup.exe: {os.path.getsize(exe) // 1024} KB")
for stary in (os.path.join(dl, "Poke-Installer.cmd"), os.path.join(REPO, "installer", "Poke-Installer.cmd"),
              os.path.join(dl, "Zaczepki-Instalator.cmd"), os.path.join(REPO, "installer", "Zaczepki-Instalator.cmd")):
    if os.path.exists(stary):
        os.remove(stary)

print(f"Version {wersja}: {len(pliki)} files, zip {os.path.getsize(os.path.join(dl, 'Poke-plugin.zip')) // 1024} KB")

# stare nazwy z wersji ≤1.3.0 (folder i zip)
for stare in (os.path.join(REPO, "plugin", "zaczepki"), os.path.join(dl, "zaczepki.zip"), os.path.join(dl, "Zaczepki-plugin.zip"),
              os.path.join(dl, "Zaczepki-Installer.cmd"), os.path.join(REPO, "installer", "Zaczepki-Installer.cmd")):
    if os.path.isdir(stare):
        shutil.rmtree(stare)
    elif os.path.exists(stare):
        os.remove(stare)
