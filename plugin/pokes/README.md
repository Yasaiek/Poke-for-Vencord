# Poke – TeamSpeak pokes for Discord

A Vencord userplugin: a popup in the middle of the screen, a shaking window and a voice saying
“Hey, wake up!” (7 languages, 4 voices). Right-click a person → Poke…, or type `/poke`.

## Manual install

1. You need Vencord built from source (git, Node.js, pnpm).
2. Put this `pokes` folder into `Vencord/src/userplugins/` (your other plugins stay as they are).
3. Run `BUILD-AND-RESTART.cmd` from this folder, or `pnpm build` in the Vencord folder, and restart Discord.
4. Discord → Settings → Vencord → Plugins → enable **Poke**.

Easier: `Poke-Installer.cmd` from https://yasaiek.github.io/Poke-for-Vencord/ does all of this for you.

## Updates

After Discord starts, the plugin checks `plugin/manifest.json` in the GitHub repository (the “GitHub repository”
setting), downloads the new files into this folder only and rebuilds Vencord. Then just restart Discord.

More: https://github.com/Yasaiek/Poke-for-Vencord
