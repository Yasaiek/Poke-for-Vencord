"""
Poke for Discord Phoenix (Sunbird) – builds plugin/sunbird/poke.js and external.json.

  py tools/build_sunbird.py            poke.js + external.json, with the voice library that is in the repository
  py tools/build_sunbird.py --voice    also builds plugin/sunbird/poke-voice.dll from plugin/sunbird/voice (Rust, ffmpeg)

The version is WERSJA from plugin/pokes/index.tsx, the same as the Vencord plugin's.
poke.js names the library by its SHA-256 and by the release it came with (VOICE_TAG): Sunbird asks the user about every
new library, so build a new one only when it really changes, and then set VOICE_TAG to that release.
esbuild: POKE_ESBUILD (folder of the npm package), by default the one in Documents/Vencord.
"""

import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys

VOICE_TAG = "v1.9.0"

REPO = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SB = os.path.join(REPO, "plugin", "sunbird")
VOICE = os.path.join(SB, "voice")
DLL = os.path.join(SB, "poke-voice.dll")
DESCRIPTION = "TeamSpeak-style pokes: a popup and a “Hey, wake up!” voice. Works with Poke for Vencord. Right-click a person, or /poke."
PERMISSIONS = "gateway discord native"


def build_voice():
    voices = os.path.join(REPO, "plugin", "pokes", "voices")
    out = bytearray()
    for f in sorted(os.listdir(voices)):
        if f.endswith(".ogg"):
            pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(voices, f), "-ac", "1", "-ar", "24000", "-f", "s16le", "-"],
                                 check=True, capture_output=True, stdin=subprocess.DEVNULL).stdout
            name = f[:-4].encode()
            out += bytes([len(name)]) + name + struct.pack("<I", len(pcm)) + pcm
    with open(os.path.join(VOICE, "clips.bin"), "wb") as fh:
        fh.write(out)
    # no folder names of this computer in the library
    home = os.path.expanduser("~")
    env = dict(os.environ, CARGO_ENCODED_RUSTFLAGS="\x1f".join(
        ["-C", "linker-flavor=ld.lld", f"--remap-path-prefix={REPO}=poke", f"--remap-path-prefix={home}=home"]))
    subprocess.run(["cargo", "build", "--release", "--offline"], cwd=VOICE, env=env, check=True, stdin=subprocess.DEVNULL)
    shutil.copy2(os.path.join(VOICE, "target", "release", "poke_voice.dll"), DLL)
    print(f"poke-voice.dll: {os.path.getsize(DLL) // 1024} KB")


def build_plugin():
    version = re.search(r'export const WERSJA = "([\d.]+)"', open(os.path.join(REPO, "plugin", "pokes", "index.tsx"), encoding="utf-8").read()).group(1)
    sha = hashlib.sha256(open(DLL, "rb").read()).hexdigest()
    esbuild = os.environ.get("POKE_ESBUILD") or os.path.join(os.path.expanduser("~"), "Documents", "Vencord", "node_modules", "esbuild")
    header = "\n".join([f"// @description {DESCRIPTION}", f"// @version {version}", "// @author Yasaiek", "// @platform desktop", f"// @permissions {PERMISSIONS}",
                        "// Built from plugin/sunbird/src – https://github.com/Yasaiek/Poke-for-Vencord"])
    options = {
        "entryPoints": [os.path.join(SB, "src", "poke.ts")], "bundle": True, "format": "iife", "target": "es2020", "charset": "utf8", "legalComments": "none",
        "outfile": os.path.join(SB, "poke.js"), "banner": {"js": header}, "logLevel": "warning",
        "define": {"VERSION": json.dumps(version), "VOICE_SHA256": json.dumps(sha),
                   "VOICE_URL": json.dumps(f"https://github.com/Yasaiek/Poke-for-Vencord/releases/download/{VOICE_TAG}/poke-voice.dll")},
    }
    subprocess.run(["node", "-e", f"require({json.dumps(esbuild)}).buildSync({json.dumps(options)})"], check=True, stdin=subprocess.DEVNULL)
    js = open(os.path.join(SB, "poke.js"), "rb").read()
    with open(os.path.join(SB, "external.json"), "w", encoding="utf-8", newline="\n") as fh:
        json.dump([{"name": "poke", "version": version, "description": DESCRIPTION, "platform": "desktop", "url": "poke.js", "sha256": hashlib.sha256(js).hexdigest()}],
                  fh, ensure_ascii=False, indent=1)
    print(f"poke.js {version}: {len(js) // 1024} KB")


if __name__ == "__main__":
    if "--voice" in sys.argv:
        build_voice()
    build_plugin()
