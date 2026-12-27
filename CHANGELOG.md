# Changelog

## 1.9.0
- **Poke for Discord Phoenix.** It runs in Phoenix, Discord's new app, through [Sunbird](https://sunbird.tools/): add the repository `Yasaiek/Poke-for-Vencord` in Sunbird's plugin catalog and install “poke”.
- **Vencord and Phoenix users can poke each other** – popup, voice, voice channel invites and the 👀 confirmation work both ways.
- In Phoenix the voice needs your permission (“Allow Native Code”), because Sunbird plugins can't play sound by themselves. Phoenix doesn't allow Poke's styles, your own images, the banner or custom sounds yet.
- The Vencord plugin itself hasn't changed.

## 1.8.5
- **Woman 2 has her earlier voice back** in all 7 languages, at the same volume as the other voices. The 1.8.1 Polish clip sounded like it said “hej” twice.

## 1.8.4
- **The banner is back, but only for people without Poke.** They get a picture that looks like the Poke popup in your style (all 7 styles: Poke, Discord, Cyber, Anime, Terminal, Vapor, Minimal) with your avatar, the message and a GitHub download link, plus the “Get it here” text link. People who have Poke get just the text, instantly.
- New setting: **Banner for people without Poke** (on by default).

## 1.8.3
- People without Poke get one extra line under the poke: “Don't have Poke? Get it here”, with the link on “here” (no preview). People who have Poke don't see it.

## 1.8.2
- **Pokes are plain text now.** No picture card and no link preview banner – nothing gets uploaded, so pokes go out instantly to everyone. The “Download Poke” link is still there.

## 1.8.1
- **New voices made with ElevenLabs** in all 7 languages (Woman = Lily, Woman 2 = Matilda, Man = Liam, plus the Japanese anime girl), all at the same, calmer volume – clearer and pronounced properly. Voices: elevenlabs.io.

## 1.8.0
- **Pokes to people with Poke go out instantly.** The picture card is only for people the plugin doesn't know to have Poke; everyone else gets just the text – no waiting for an upload.
- **👀 delivery confirmation:** when a poke reaches someone with Poke, their plugin adds a 👀 reaction and you get “👀 kuba_99 got your poke”. That's also how the plugin learns who has Poke (plus anyone who poked you). Can be switched off (“Confirm received pokes”).
- The Poke… window closes right away and the poke is sent in the background.
- The card is a JPG now – several times smaller than the PNG, so it uploads faster.

## 1.7.3
- Fixed: opening Favorites (or a category) in the GIF browser could freeze Discord – every GIF played at once. Now only the GIFs you can see play, and the list loads 24 at a time as you scroll.

## 1.7.2
- The plugin's author in Vencord's plugin list is now Yasaiek.

## 1.7.1
- **GIF browser like Discord's** in the Poke… window: search Tenor, ★ Favorites, Trending and the categories – click a GIF to add it (up to 4).
- **Fixed: “Invite to my channel” didn't show** even when you were in a voice channel. Discord's voice state has no server in it, so the plugin now takes the server from the channel. The same fix makes “Only from another voice channel” work.
- **Your own sounds** in the settings list only the sounds you replaced; a “Replace: [voice] [Choose file]” row adds a new one (the built-in ones aren't listed anymore).
- Installer: no more “127.0.0.1 refused to connect” – it stays open as long as its window is, instead of quitting when Edge hands the window to another process.
## 1.7.0
- **New installer: Poke-Setup.exe** instead of the .cmd – a small window with 7 languages: pick your Vencord folder (or download a fresh one), click Install. It brings its own portable Node.js and pnpm, backs up the old plugin folder, touches no other userplugin, hooks Vencord into Discord and restarts it. The plugin's auto-updater builds with the same Node.js.
- **Poke windows got their own look**, with 7 styles like DMLogger has: Poke, Discord, Cyber, Anime, Terminal, Vaporwave, Minimal. Change it in the settings (with a live preview and a “Show a sample poke” button) or straight from the 🎨 icon in the corner of any Poke window.
- **Favorite GIFs**: the ★ button in the Poke… window shows the GIFs you starred in Discord's GIF picker – click to add up to 4.
- **Pokes are signed**: every poke carries an invisible signature tied to the sender, the receiver, the text and the time. Only the plugin can send one – a poke typed by hand or copied from chat doesn't pop up for anyone, and an old one expires after 15 minutes. Pokes from versions before 1.7.0 are no longer accepted, so update everyone (it happens automatically).
- **Poke card for people without the plugin**: the poke comes with a picture that looks like the Poke popup (your avatar, the text and “Install Poke”) instead of a plain link. Can be switched off; then Discord shows the banner under the link again.
- **Voice channel invites fixed**: the option now shows whenever you're in a voice channel on a server. If the other person isn't on that server, they get a server invite too (24 h) and Join takes them through it straight into your channel.
- The “Poke…” submenu only has “Block pokes from this person” now; “Always allow” stays in the settings.

## 1.6.0
- Voice channel invites: if you're in a voice channel on a server the other person is also on, the poke invites them to it (“Invite to my channel #name” in the Poke… window, on by default, also for Quick poke). They get “🔊 Join channel” / “Not now” in the poke popup, and Join puts them straight into your channel. People without the plugin see a normal clickable channel link.
- The per-person switches (block pokes / always allow) are now in a submenu of “Poke…” – click Poke… to send, hover it for the switches. The separate “Pokes ›” submenu is gone.
- The repository is now `Yasaiek/Poke-for-Vencord`.

## 1.5.1
- New setting “Chime before the voice”: a short ding-dong first, then the voice – or your own chime, if you replaced it in “Your own sounds”.

## 1.5.0
- New name: **Poke** (was Zaczepki). The repository is `Yasaiek/Poke-for-Vencord`, the downloads are `Poke-Installer.cmd` and `Poke-plugin.zip`. Your settings move over to the new name by themselves, and the plugin is on by default after install. Pokes sent by older versions are still recognised.
- Settings that cancel each other out switch each other off: turning on “from strangers” turns off “from server members” (strangers already include them), and the other way round. Options that depend on another one are greyed out while it's off (everything about receiving when receiving is off, the voice options when the sound is off, the link address when the banner link is off).
- Website: a live Discord preview – a member list, the right-click menu with Poke… and Quick poke, the send window and the poke the other person gets.

## 1.4.0
- New Japanese voice: Anime girl (「ねえねえ、起きてよ〜！」).
- Everything that can't be translated now has an English name: the plugin folder is `pokes` (was `zaczepki`), the download is `Zaczepki-plugin.zip`, the command is `/poke`, and the files inside are English too (`voices/`, `tools/`, `BUILD-AND-RESTART.cmd`). Your saved settings carry over.
- The installer and the auto-updater move the old `zaczepki` folder out of Vencord, so the plugin isn't built twice. They only touch it when it really is Zaczepki.

## 1.3.0
- Three voices: Woman, Woman 2 and Man. Sweet girl (UwU) is gone; if you had it picked, you get Woman.
- Your own sounds: in the plugin settings you can swap any voice or the chime for your own file (mp3, ogg, wav, m4a, opus, up to 3 MB). It's kept only on your computer and plays whatever the voice language is. The old “custom sound link” setting is replaced by this.
- The Polish voices say the whole “Hej, obudź się” again – the last word was sometimes cut off as noise.

## 1.2.0
- “Poke…” and “Quick poke” are now right in the right-click menu of a person; the per-person switches (block, always allow) moved to the “Pokes” submenu.
- Images and GIFs in pokes: paste with Ctrl+V, drag a file in, pick one with the 📎 button, or paste a Tenor/Giphy link. Files are sent as normal Discord attachments (up to 4, 10 MB each).
- Text is shown with Discord's own formatting – bold, emoji, spoilers, links – with a live preview while you type.
- No IP loggers: the poke popup only loads images and GIFs from Discord's servers (attachments and Discord's media proxy). Any other address is never loaded by itself; links stay text you choose to click.
- People without the plugin now see a “Get Zaczepki” link under the poke, and Discord shows a banner for it in their language. Optional: your own Cloudflare Worker (`worker/`) puts your name in the banner title.
- Website: snow, drifting lights in the background, a light that follows the mouse and a scroll bar.

## 1.1.0
- Who can poke you is now a set of switches – from friends, from server members, from strangers – instead of one choice. Your old setting is carried over on the first start.
- New switch “Only from another voice channel”: a poke only gets through when you're both in voice on the same server, but in different channels, like on TeamSpeak. People on the always-allowed list still get through.
- New voices made with Chatterbox Multilingual: Classic (woman), Classic (man), Mommy and Sweet girl (UwU) say “Hey, wake up!” natively in Polish, English, German, Spanish, French and Japanese (Ukrainian with Kokoro). Old styles you picked before are switched to the closest new one.
- The plugin updates itself: after Discord starts it checks `plugin/manifest.json` on GitHub, downloads the new files into its own folder only and rebuilds Vencord. Settings → Zaczepki has “Check now” and an on/off switch.
- Installer for Windows (`Zaczepki-Installer.cmd`): finds Vencord built from source (or installs it), adds only Zaczepki and builds it. Your other userplugins are never touched.

## 1.0.0
- First version: pokes from the right-click menu or `/zaczep`, a popup with the text, a shaking window, a notification when Discord is in the background, delays against spam, “Do Not Disturb” handling and 7 languages set separately for the menus, the popup, the voice and sent pokes.
