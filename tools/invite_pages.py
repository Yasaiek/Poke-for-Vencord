"""
Builds the invite pages docs/z/<lang>.html that the poke links to for people without the plugin.
Discord reads their Open Graph tags and shows a banner (docs/img/banner-<lang>.png) under the poke;
a person who clicks is sent straight to the install section of the website.

    py tools/invite_pages.py
"""
import html
import os

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SITE = "https://yasaiek.github.io/Poke-for-Vencord"

T = {
    "pl": ("Masz zaczepkę na Discordzie!", "Ktoś zaczepił cię wtyczką Poke. Zainstaluj ją, a zamiast zwykłej wiadomości dostaniesz okienko, trzęsienie okna i głos „Hej, obudź się!”."),
    "en": ("You got a poke on Discord!", "Someone poked you with the Poke plugin. Install it and instead of a plain message you'll get a popup, a shaking window and a “Hey, wake up!” voice."),
    "de": ("Du wurdest auf Discord angestupst!", "Jemand hat dich mit dem Plugin Poke angestupst. Installier es, dann bekommst du statt einer normalen Nachricht ein Fenster, Wackeln und die Stimme „Hey, wach auf!“."),
    "es": ("¡Te dieron un toque en Discord!", "Alguien te dio un toque con el plugin Poke. Instálalo y en vez de un mensaje normal tendrás una ventana, la pantalla temblando y la voz «¡Oye, despierta!»."),
    "fr": ("Tu as reçu un poke sur Discord !", "Quelqu'un t'a poké avec le plugin Poke. Installe-le et au lieu d'un simple message tu auras une fenêtre, l'écran qui tremble et la voix « Hé, réveille-toi ! »."),
    "uk": ("Тебе тицьнули в Discord!", "Хтось тицьнув тебе плагіном Poke. Встанови його — і замість звичайного повідомлення отримаєш вікно, трясіння й голос «Гей, прокинься!»."),
    "ja": ("Discordでつんつんされました！", "誰かがPokeプラグインであなたをつんつんしました。インストールすると、普通のメッセージの代わりにポップアップ、ウィンドウの揺れ、「ねえ、起きて！」の声が届きます。"),
}

TPL = """<!DOCTYPE html>
<html lang="{l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{t}</title>
<meta name="description" content="{d}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Poke">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{site}/z/{l}.html">
<meta property="og:image" content="{site}/img/banner-{l}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ff4d2e">
<link rel="icon" href="../img/icon.svg" type="image/svg+xml">
<link rel="icon" href="../img/icon.png" type="image/png" sizes="256x256">
<link rel="apple-touch-icon" href="../img/icon.png">
<meta http-equiv="refresh" content="0; url=../index.html#install">
<script>try{{localStorage.setItem("poke-lang","{l}")}}catch(e){{}}location.replace("../index.html#install")</script>
</head>
<body style="background:#0e0e11;color:#f2f2f5;font:16px system-ui;padding:40px">
<p><a href="../index.html#install" style="color:#ff4d2e">{t}</a></p>
</body>
</html>
"""

os.makedirs(os.path.join(ROOT, "docs", "z"), exist_ok=True)
for l, (t, d) in T.items():
    with open(os.path.join(ROOT, "docs", "z", f"{l}.html"), "w", encoding="utf-8", newline="\n") as f:
        f.write(TPL.format(l=l, t=html.escape(t), d=html.escape(d), site=SITE))
print("OK", len(T), "pages")
