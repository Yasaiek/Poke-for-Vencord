<p align="center"><img src="docs/img/icon.svg" width="104" alt=""></p>
<h1 align="center">Poke – TeamSpeak pokes for Discord</h1>
<p align="center">A plugin for Vencord and Discord Phoenix that brings back TeamSpeak's pokes. Someone pokes you and you get a popup in the middle of the screen, the Discord window shakes and a voice says “Hey, wake up!”. 7 languages, 3 voices.</p>
<p align="center"><a href="README.md" title="English"><img src="docs/flags/en.svg" width="24" alt="English"></a> <a href="docs/readme/README.pl.md" title="Polski"><img src="docs/flags/pl.svg" width="24" alt="Polski"></a></p>
<p align="center">
  <a href="https://github.com/Yasaiek/Poke-for-Vencord/releases/latest/download/Poke-Setup.exe"><b>⬇ Installer for Windows</b></a> &nbsp;·&nbsp;
  <a href="https://yasaiek.github.io/Poke-for-Vencord/download/Poke-plugin.zip">Plugin .zip</a> &nbsp;·&nbsp;
  <a href="https://yasaiek.github.io/Poke-for-Vencord/"><b>🌐 Website</b></a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a> &nbsp;·&nbsp;
  <a href="https://github.com/Yasaiek/Poke-for-Vencord/issues/new">Report a bug</a> &nbsp;·&nbsp;
  <a href="#support">☕ Support</a>
</p>

> [!TIP]
> **🔥 Discord Phoenix** – Poke now works in Phoenix, Discord's new app rebuilt in Rust, through [Sunbird](https://sunbird.tools/). Vencord and Phoenix users can poke each other. [How to add it](#phoenix)

> [!NOTE]
> Poke for Vencord is a **userplugin for [Vencord](https://vencord.dev) built from source**. The installer sets everything up and touches only its own folder – your other userplugins stay exactly as they are.

<p align="center"><img src="docs/img/panel.png" alt="A received poke" width="880"></p>
<table align="center"><tr>
<td align="center" valign="top"><img src="docs/img/voices.png" alt="Voices" width="430"></td>
<td align="center" valign="top"><img src="docs/img/settings.png" alt="Who can poke you" width="430"></td>
</tr></table>

## What it does

- **Pokes like on TeamSpeak** – Right-click a person → Poke… or Quick poke, or type `/poke`. They get a popup with your text, a voice and a shaking window.
- **Text, images and GIFs** – Discord formatting with a live preview; paste an image with Ctrl+V, drag a file in or paste a Tenor/Giphy link. Files go as normal Discord attachments.
- **No IP loggers** – The popup only loads images and GIFs from Discord's own servers. Nothing from any other address is ever loaded by itself.
- **An invite for everyone else** – People without Poke get a banner picture in your poke style (your avatar, the message and a GitHub download link) plus a “Get it here” link. People who have Poke get just the text. You can turn the banner off in settings.
- **One line, three voices** – Woman, Woman 2 and Man, plus a chime-only option or a random pick.
- **Your own sounds** – Swap any voice or the chime for your own file (mp3, ogg, wav, m4a, opus, up to 3 MB) right in the plugin settings. It stays on your computer.
- **7 languages, each set on its own** – Polish, English, German, Spanish, French, Ukrainian and Japanese, separately for the menus, the popup, the voice and the pokes you send.
- **You decide who can poke you** – Switches for friends, server members and strangers, an always-allowed list and a blocked list (also on the right-click menu).
- **Only from another voice channel** – Optional: a poke only gets through when you're both in voice on the same server, but in different channels, just like TeamSpeak.
- **No spam** – A delay between your own pokes, and pokes from one person that come too often stay a normal message. “Do Not Disturb” can mute or ignore pokes.
- **Works without the plugin too** – A poke is a normal direct message with an invisible marker, so people without Poke just see your text.
- **Updates itself** – After Discord starts, the plugin checks this repository, downloads the new version into its own folder and rebuilds Vencord. You only restart Discord.

## Tutorial

1. **Download the installer** – Get [Poke-Setup.exe](https://github.com/Yasaiek/Poke-for-Vencord/releases/latest/download/Poke-Setup.exe) and run it. It opens a small window: pick your Vencord folder (or let it download a fresh one) and click Install.
2. **Let it find Vencord** – It looks for Vencord built from source in the usual places (Documents, Desktop, Downloads…). If it's not there, paste the path, or press Enter and it installs Vencord from source for you.
3. **It installs only Poke** – The plugin goes to `Vencord/src/userplugins/pokes`. Nothing is deleted: your other userplugins and their files stay as they are, and the installer lists them so you can see it.
4. **Build and restart** – The installer gets a portable Node.js and pnpm (nothing is installed system-wide), builds Vencord, hooks it into Discord if needed and restarts Discord. A backup of the old plugin folder and `dist` goes to `%LOCALAPPDATA%\Yasaiek\Poke\backup`.
5. **Turn it on** – Discord → Settings → Vencord → Plugins → check **Poke** is on (it's enabled by default). Its settings are in the plugin's cog.
6. **Poke someone** – Right-click a person → Poke… (or Quick poke to send your default text at once). Enter sends, Shift+Enter makes a new line.

### Manual install

1. You need Vencord built from source (git, Node.js and pnpm):
   ```
   git clone https://github.com/Vendicated/Vencord
   cd Vencord
   pnpm install --frozen-lockfile
   pnpm build
   pnpm inject
   ```
2. Download [Poke-plugin.zip](https://yasaiek.github.io/Poke-for-Vencord/download/Poke-plugin.zip) and extract the `pokes` folder into `Vencord/src/userplugins/`.
3. Run `BUILD-AND-RESTART.cmd` from that folder (or `pnpm build` in the Vencord folder) and restart Discord.
4. Enable **Poke** in Settings → Vencord → Plugins.

<h2 id="phoenix">🔥 Discord Phoenix (Sunbird)</h2>

1. Install [Sunbird](https://sunbird.tools/) and start Discord through it.
2. In Sunbird's settings open **Plugin Catalog**, click **+** (Add Repository) and paste `Yasaiek/Poke-for-Vencord`.
3. Install **poke**. New versions come through Sunbird.
4. Sunbird asks whether Poke may run native code. Pick **Allow Native Code** if you want to hear the voice.

**Why native code?** Sunbird plugins can't play sound, so Poke brings a small library ([source](plugin/sunbird/voice/src/lib.rs)). It plays the built-in voices and opens the chat in the same Discord, and nothing else – no network, no files. Without it everything except the voice works.

**Vencord ↔ Phoenix.** Both versions send the same message with the same signature, so pokes work both ways: popup, voice, voice channel invite and the 👀 confirmation.

**What Phoenix doesn't allow yet.** The popup is drawn by Sunbird, without Poke's 7 styles. You can't send your own image or the banner for people without Poke (a Tenor or Giphy link works), and images from pokes are shown in the chat. The popup shakes, not the whole window. There are no custom sounds and no reading the text aloud.

## Questions

**Does the other person need the plugin?**  
For the popup and the voice, yes. Without it they get a normal message with your text, so nothing is lost.

**Can someone spam me with pokes?**  
Hardly. By default only friends can poke you, and pokes from one person that come more often than your delay stay a normal message, with no popup or sound. You can also block people.

**Does it work in server channels?**  
No. Pokes only work in one-on-one direct messages, so nobody can poke a whole channel or group.

**Where do the voices come from?**  
They're made with [ElevenLabs](https://elevenlabs.io) text-to-speech – the same line in every language, built into the plugin, so nothing is downloaded while it runs. Voices: elevenlabs.io. Woman 2 is the exception: she was made locally with Chatterbox (Kokoro for Ukrainian).

**Is it allowed?**  
Client mods, Vencord included, are against Discord's Terms of Service. The plugin only sends normal messages when you click, but you use it at your own risk.

**Windows warns about the installer.**  
`Poke-Setup.exe` isn't code-signed, so SmartScreen may ask – click *More info → Run anyway*. It's built from [`installer/`](installer) (Go, no dependencies); you can build it yourself with `go build` there.

## For developers

The plugin lives in [`plugin/pokes`](plugin/pokes); [`plugin/manifest.json`](plugin/manifest.json) is what the auto-updater and the installer read.

- **Phoenix** – [`plugin/sunbird`](plugin/sunbird): `src/` is the plugin, `voice/` the sound library (Rust). `py tools/build_sunbird.py` builds `poke.js` and `external.json`, `node plugin/sunbird/test.mjs` checks it against the Vencord plugin's own message code.
- **Voices** – `tools/generate_voices_elevenlabs.py` (plain Python, an ElevenLabs API key with Text to Speech + Voices) makes all clips, keeps a backup of the old ones in `tools/old_voices` and rewrites `voices.ts`. The older local generators (`generate_voices.py` with Chatterbox, `generate_voices_kokoro.py`) are still there.
- **Invite banners** – `docs/img/banner-<lang>.png` and the pages `docs/z/<lang>.html` (built by `py tools/invite_pages.py`). The Worker in `worker/` is optional: `npx wrangler deploy` in that folder, then set the plugin's “Link address” to `https://<your-worker>.workers.dev/?l={l}&n={n}`.
- **Release** – Raise `WERSJA` in `index.tsx`, run `py tools/package_release.py` and `py tools/build_sunbird.py`, then commit. The GitHub release carries `Poke-Setup.exe`, `Poke-plugin.zip`, `poke.js`, `external.json` and `poke-voice.dll`. Everyone with auto-updates on gets the new version on their next Discord start.

<h2 id="support">☕ Support the author</h2>

This plugin is free and made by one person after hours. If it made you laugh at least once, a coffee helps keep it going. Thank you! ♥

<p align="center">
  <a href="https://buycoffee.to/yasai"><img src="https://buycoffee.to/btn/buycoffeeto-btn-primary.svg" alt="buycoffee.to" height="40"></a>&nbsp;
  <a href="https://ko-fi.com/E1E411UW1V"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Ko-fi" height="40"></a>&nbsp;
  <a href="https://buymeacoffee.com/qvhowcvxc3"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>
</p>

## Disclaimer

Poke is not affiliated with Discord, TeamSpeak, Vencord or Sunbird. Client mods are against Discord's rules – you use it at your own risk.
