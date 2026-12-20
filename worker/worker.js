/**
 * Poke – optional Cloudflare Worker for the invite link.
 *
 * Without it the plugin links to the static pages docs/z/<lang>.html. With it, the banner title
 * can say who poked you: “jpdidi is poking you!”.
 *
 * Link format (put it in the plugin setting “Link address”):
 *     https://<your-worker>.workers.dev/?l={l}&n={n}
 *
 * Discord's crawler gets a page with Open Graph tags (title, description, banner); a person who
 * clicks is redirected to the website's install section. Nothing is stored or logged here.
 */

const SITE = "https://yasaiek.github.io/Poke-for-Vencord";

const T = {
    pl: ["{n} cię zaczepia!", "Masz zaczepkę na Discordzie!", "Zainstaluj Poke do Vencorda, a zamiast zwykłej wiadomości dostaniesz okienko, trzęsienie okna i głos „Hej, obudź się!”."],
    en: ["{n} is poking you!", "You got a poke on Discord!", "Install Poke for Vencord and instead of a plain message you'll get a popup, a shaking window and a “Hey, wake up!” voice."],
    de: ["{n} stupst dich an!", "Du wurdest auf Discord angestupst!", "Installier Poke für Vencord: statt einer normalen Nachricht bekommst du ein Fenster, Wackeln und „Hey, wach auf!“."],
    es: ["¡{n} te da un toque!", "¡Te dieron un toque en Discord!", "Instala Poke para Vencord: en vez de un mensaje normal tendrás una ventana, temblor y la voz «¡Oye, despierta!»."],
    fr: ["{n} te poke !", "Tu as reçu un poke sur Discord !", "Installe Poke pour Vencord : au lieu d'un simple message, une fenêtre, l'écran qui tremble et « Hé, réveille-toi ! »."],
    uk: ["{n} тицяє тебе!", "Тебе тицьнули в Discord!", "Встанови Poke для Vencord — замість звичайного повідомлення отримаєш вікно, трясіння й голос «Гей, прокинься!»."],
    ja: ["{n} がつんつんしています！", "Discordでつんつんされました！", "Vencord用のPokeを入れると、普通のメッセージの代わりにポップアップ、揺れ、「ねえ、起きて！」の声が届きます。"],
};

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export default {
    async fetch(request) {
        const url = new URL(request.url);
        const l = T[url.searchParams.get("l")] ? url.searchParams.get("l") : "en";
        // name: only printable text, max 32 characters
        const n = (url.searchParams.get("n") || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 32);
        const [zNazwa, bezNazwy, opis] = T[l];
        const tytul = n ? zNazwa.replace("{n}", n) : bezNazwy;
        const cel = `${SITE}/z/${l}.html`;

        // people go straight to the website; crawlers (Discord, etc.) get the Open Graph page
        const ua = request.headers.get("user-agent") || "";
        if (!/bot|crawler|spider|discord|facebookexternalhit|embedly|slack|telegram|whatsapp|twitter/i.test(ua)) {
            return Response.redirect(`${SITE}/index.html#install`, 302);
        }

        const html = `<!DOCTYPE html><html lang="${l}"><head><meta charset="utf-8">
<title>${esc(tytul)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Poke">
<meta property="og:title" content="${esc(tytul)}">
<meta property="og:description" content="${esc(opis)}">
<meta property="og:url" content="${esc(cel)}">
<meta property="og:image" content="${SITE}/img/banner-${l}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ff4d2e">
</head><body></body></html>`;
        return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } });
    },
};
