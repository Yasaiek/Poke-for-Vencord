/*
 * Poke — zaczepki jak na TeamSpeaku, tylko na Discordzie.
 *
 * Wysyłanie: PPM na osobie → Zaczep… (albo /poke). Leci zwykła DM-ka z ukrytym znacznikiem,
 * więc kto nie ma wtyczki, zobaczy normalną wiadomość. Kto ma, dostanie okienko, głos „Hej, obudź się!”
 * w wybranym stylu i języku, trzęsienie okna i powiadomienie.
 *
 * Głosy: voices/*.ogg (tools/generate_voices_elevenlabs.py, ElevenLabs — źródło: elevenlabs.io) są wklejane do wtyczki przy buildzie.
 */

import { ApplicationCommandInputType, ApplicationCommandOptionType, findOption } from "@api/Commands";
import { NavContextMenuPatchCallback } from "@api/ContextMenu";
import { showNotification } from "@api/Notifications";
import * as DataStore from "@api/DataStore";
import { definePluginSettings, PlainSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Heading } from "@components/Heading";
import { Margins } from "@components/margins";
import { Paragraph } from "@components/Paragraph";
import { fetchUserProfile, openInviteModal, openPrivateChannel, sendMessage } from "@utils/discord";
import { Logger } from "@utils/Logger";
import { ModalRoot as StaryModalRoot, ModalSize } from "@utils/modal";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import type { CloudUpload as TCloudUpload, RenderModalProps } from "@vencord/discord-types";
import { CloudUploadPlatform } from "@vencord/discord-types/enums";
import { findByPropsLazy, findLazy } from "@webpack";
import {
    ChannelStore, closeModal, Constants, GuildMemberStore, GuildStore, Menu, openModal, Parser, PresenceStore,
    RelationshipStore, RestAPI, SelectedChannelStore, showToast, UserProfileStore, UserSettingsActionCreators, UserSettingsProtoStore, UserStore,
    useEffect, useRef, useState, VoiceStateStore
} from "@webpack/common";

import { GLOSY } from "./voices";
import { Jezyk, JEZYKI, Klucz, NAZWY_JEZYKOW, rozwiaz, STYLE, Styl, tl } from "./i18n";
import managedStyle from "./style.css?managed";

const NAZWA = "Poke";
const STARA_NAZWA = "Zaczepki"; // nazwa wtyczki do 1.4.0 — stąd przenosimy zapisane ustawienia
const logger = new Logger(NAZWA, "#ff7a45");

// Wersja tej wtyczki — porównywana z plugin/manifest.json w repozytorium na GitHubie (autoaktualizacja).
export const WERSJA = "1.8.4";
const REPO_DOMYSLNE = "Yasaiek/Poke-for-Vencord";
const LINK_DOMYSLNY = "https://yasaiek.github.io/Poke-for-Vencord/z/{l}.html";
const CloudUpload: typeof TCloudUpload = findLazy(m => m.prototype?.trackUploadFinished);
const MAKS_PLIK = 10 * 1024 * 1024; // limit Discorda bez Nitro
const MAKS_PLIKOW = 4;
const Native = VencordNative.pluginHelpers.Poke as PluginNative<typeof import("./native")>;

// Niewidzialny znacznik na końcu wiadomości (+ stała końcówka „· Poke”, gdyby Discord go zjadł).
const ZNACZNIK = "\u2063\u2062\u2063";
const KONCOWKA = "· Poke";

// ================================================================= motywy okienek (jak w DMLoggerze)
export const MOTYWY = ["poke", "discord", "cyber", "anime", "terminal", "vapor", "minimal"] as const;
type Motyw = typeof MOTYWY[number];
const KOLOR_MOTYWU: Record<Motyw, string> = {
    poke: "#ff6a3d", discord: "#5865f2", cyber: "#00e5ff", anime: "#ff5fa2", terminal: "#33ff66", vapor: "#ff71ce", minimal: "#b5bac1"
};

// ================================================================= języki
// Uwaga: tylko PlainSettings (bez proxy) — opisy ustawień są czytane w trakcie liczenia wartości domyślnych.
const plain = () => (PlainSettings.plugins as any)?.[NAZWA] ?? {};
const jezykUI = (): Jezyk => rozwiaz(plain().jezykInterfejsu);
const jezykPowiadomien = (): Jezyk => rozwiaz(plain().jezykPowiadomien);
const jezykGlosu = (): Jezyk => rozwiaz(plain().jezykGlosu);
const jezykWiadomosci = (): Jezyk => rozwiaz(plain().jezykWiadomosci);
const T = (k: Klucz, v?: Record<string, string | number>) => tl(jezykUI(), k, v);
const motyw = (m: unknown = plain().motyw): Motyw => (MOTYWY as readonly unknown[]).includes(m) ? m as Motyw : "poke";
const klasaOkna = (m?: unknown) => `vc-poke vc-poke-t-${motyw(m)}`;

/** Ustawienie z nazwą i opisem tłumaczonym na żywo (getter, czytany przy każdym renderze ustawień). */
function opisane<D extends object>(def: D, nazwa: Klucz, opis: Klucz): D & { displayName: string; description: string; } {
    Object.defineProperties(def, {
        displayName: { get: () => T(nazwa), enumerable: true },
        description: { get: () => T(opis), enumerable: true },
    });
    return def as any;
}

function wybor(nazwa: Klucz, opis: Klucz, opcje: () => { label: string; value: string; default?: boolean; }[]) {
    const def = opisane({ type: OptionType.SELECT as const }, nazwa, opis);
    Object.defineProperty(def, "options", { get: opcje, enumerable: true });
    return def as typeof def & { options: { label: string; value: string; default?: boolean; }[]; };
}

const opcjeJezyka = () => [
    { label: T("o_auto"), value: "auto", default: true },
    ...JEZYKI.map(j => ({ label: NAZWY_JEZYKOW[j], value: j }))
];

// ================================================================= ustawienia
const settings = definePluginSettings({
    odbieranie: opisane({ type: OptionType.BOOLEAN, default: true }, "s_odbieranie", "d_odbieranie"),
    // kto może zaczepiać — każdy przełącznik osobno (lista „zawsze dozwoleni” przechodzi zawsze, zablokowani nigdy)
    odZnajomych: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_odZnajomych", "d_odZnajomych"),
    odSerwerow: opisane({ disabled: () => !settings.store.odbieranie, onChange: (v: boolean) => { if (v) settings.store.odNieznajomych = false; }, type: OptionType.BOOLEAN, default: false }, "s_odSerwerow", "d_odSerwerow"),
    odNieznajomych: opisane({ disabled: () => !settings.store.odbieranie, onChange: (v: boolean) => { if (v) settings.store.odSerwerow = false; }, type: OptionType.BOOLEAN, default: false }, "s_odNieznajomych", "d_odNieznajomych"),
    tylkoInnyKanalVoice: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: false }, "s_tylkoVoice", "d_tylkoVoice"),
    serwery: opisane({ disabled: () => !settings.store.odbieranie || !settings.store.odSerwerow, type: OptionType.STRING, default: "" }, "s_serwery", "d_serwery"),
    dozwoleni: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.STRING, default: "" }, "s_dozwoleni", "d_dozwoleni"),
    zablokowani: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.STRING, default: "" }, "s_zablokowani", "d_zablokowani"),
    odstepOdbierania: opisane({ disabled: () => !settings.store.odbieranie,
        type: OptionType.SLIDER, default: 10, markers: [0, 5, 10, 30, 60, 120, 300], stickToMarkers: false
    }, "s_odstepOdbierania", "d_odstepOdbierania"),
    odstepWysylania: opisane({
        type: OptionType.SLIDER, default: 15, markers: [0, 5, 15, 30, 60, 120, 300], stickToMarkers: false
    }, "s_odstepWysylania", "d_odstepWysylania"),
    okno: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_okno", "d_okno"),
    motyw: wybor("s_motyw", "d_motyw", () => MOTYWY.map(m => ({ label: T(`mt_${m}` as Klucz), value: m, default: m === "poke" }))),
    podgladMotywu: { type: OptionType.COMPONENT, component: () => <PodgladMotywu /> },
    trzesienie: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_trzesienie", "d_trzesienie"),
    powiadomienie: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_powiadomienie", "d_powiadomienie"),
    potwierdzaj: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_potwierdzaj", "d_potwierdzaj"),
    dnd: Object.assign(wybor("s_dnd", "d_dnd", () => [
        { label: T("o_dndNormalnie"), value: "normalnie" },
        { label: T("o_dndCicho"), value: "cicho", default: true },
        { label: T("o_dndIgnoruj"), value: "ignoruj" },
    ]), { disabled: () => !settings.store.odbieranie }),
    dzwiek: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_dzwiek", "d_dzwiek"),
    styl: Object.assign(wybor("s_styl", "d_styl", () => [
        ...STYLE.map(s => ({ label: T(`st_${s}` as Klucz), value: s, default: s === "woman" })),
        { label: T("st_chime"), value: "chime" },
        { label: T("st_random"), value: "random" },
    ]), { disabled: () => !settings.store.odbieranie || !settings.store.dzwiek }),
    jezykGlosu: Object.assign(wybor("s_jezykGlosu", "d_jezykGlosu", opcjeJezyka), { disabled: () => !settings.store.odbieranie || !settings.store.dzwiek }),
    glosnosc: opisane({ disabled: () => !settings.store.odbieranie || !settings.store.dzwiek, type: OptionType.SLIDER, default: 70, markers: [0, 25, 50, 75, 100], stickToMarkers: false }, "s_glosnosc", "d_glosnosc"),
    podglad: {
        type: OptionType.COMPONENT,
        component: () => (
            <section>
                <Heading className={Margins.bottom8}>{T("s_podglad")}</Heading>
                <Button size="small" onClick={() => zagraj(settings.store.czytajTresc ? T("w_placeholder") : "")}>{T("b_podglad")}</Button>
            </section>
        )
    },
    dzwonekPrzed: opisane({ disabled: () => !settings.store.odbieranie || !settings.store.dzwiek, type: OptionType.BOOLEAN, default: false }, "s_dzwonekPrzed", "d_dzwonekPrzed"),
    czytajTresc: opisane({ disabled: () => !settings.store.odbieranie || !settings.store.dzwiek, type: OptionType.BOOLEAN, default: false }, "s_czytajTresc", "d_czytajTresc"),
    wlasneDzwieki: { type: OptionType.COMPONENT, component: () => <WlasneDzwieki /> },
    jezykInterfejsu: wybor("s_jezykInterfejsu", "d_jezykInterfejsu", opcjeJezyka),
    jezykPowiadomien: Object.assign(wybor("s_jezykPowiadomien", "d_jezykPowiadomien", opcjeJezyka), { disabled: () => !settings.store.odbieranie }),
    jezykWiadomosci: wybor("s_jezykWiadomosci", "d_jezykWiadomosci", opcjeJezyka),
    domyslnaTresc: opisane({ type: OptionType.STRING, default: "" }, "s_domyslnaTresc", "d_domyslnaTresc"),
    zapraszajNaKanal: opisane({ type: OptionType.BOOLEAN, default: true }, "s_zaproszenie", "d_zaproszenie"),
    banerDlaNowych: opisane({ type: OptionType.BOOLEAN, default: true }, "s_baner", "d_baner"),
    linkZaproszenia: opisane({ type: OptionType.BOOLEAN, default: true }, "s_link", "d_link"),
    adresLinku: opisane({ disabled: () => !settings.store.linkZaproszenia, type: OptionType.STRING, default: "" }, "s_adresLinku", "d_adresLinku"),
    autoAktualizacje: opisane({ type: OptionType.BOOLEAN, default: true }, "s_autoAkt", "d_autoAkt"),
    repo: opisane({ type: OptionType.STRING, default: REPO_DOMYSLNE }, "s_repo", "d_repo"),
    aktualizacje: {
        type: OptionType.COMPONENT,
        component: () => {
            const [stan, setStan] = useState("");
            return (
                <section>
                    <Heading className={Margins.bottom8}>{T("s_aktualizacje")} · {WERSJA}</Heading>
                    <Button size="small" onClick={async () => setStan(await sprawdzAktualizacje(true))}>{T("b_sprawdz")}</Button>
                    {stan && <Paragraph className={Margins.top8}>{stan}</Paragraph>}
                </section>
            );
        }
    },
});

// ================================================================= listy ID
const lista = (s: string | undefined) => (s ?? "").split(/[\s,;]+/).filter(x => /^\d{15,21}$/.test(x));

type PoleListy = "dozwoleni" | "zablokowani" | "serwery";
function przelacz(pole: PoleListy, id: string) {
    const l = lista(settings.store[pole]);
    settings.store[pole] = (l.includes(id) ? l.filter(x => x !== id) : [...l, id]).join(", ");
}

// ================================================================= format wiadomości
/** Link „Pobierz Poke” dla osób bez wtyczki. {l} = język wiadomości, {n} = twoja nazwa (dla własnego Workera). */
function linkZaproszenia(): string {
    if (!settings.store.linkZaproszenia) return "";
    const ja: any = UserStore.getCurrentUser();
    const wzor = settings.store.adresLinku.trim() || LINK_DOMYSLNY;
    const url = wzor.replaceAll("{l}", jezykWiadomosci()).replaceAll("{n}", encodeURIComponent(ja?.globalName || ja?.username || ""));
    return /^https:\/\/[^\s<>()]+$/.test(url) ? url : "";
}

interface Dodatki { kanal?: string; kod?: string; gify?: string[]; }

/** Treść zaczepki. Ostatnia linia kończy się niewidzialnym podpisem — bez niego wtyczka zaczepki nie pokaże. */
async function zbudujWiadomosc(tekst: string, odbiorca: string, d: Dodatki = {}): Promise<string> {
    const j = jezykWiadomosci();
    const linie = [`👉 **${tl(j, "msg_tytul")}**`];
    const czysty = tekst.trim().slice(0, 500);
    if (czysty) linie.push(...czysty.split("\n").map(l => "> " + l));
    // GIF-y z ulubionych: same linki, Discord robi z nich animację (u odbiorcy przez swój proxy)
    for (const g of d.gify ?? []) if (/^https:\/\/\S+$/.test(g)) linie.push(g);
    // zaproszenie na kanał voice; kto nie jest na serwerze, dostaje też zwykłe zaproszenie Discorda
    if (d.kanal && /^\d{15,21}$/.test(d.kanal)) linie.push(`-# 🔊 <#${d.kanal}>` + (d.kod && /^[\w-]{2,32}$/.test(d.kod) ? ` · https://discord.gg/${d.kod}` : ""));
    const link = linkZaproszenia();
    // kto (o ile wiemy) nie ma Poke, dostaje linijkę z linkiem; <link> wyłącza podgląd, bez banera
    if (link && !maPoke.has(odbiorca)) linie.push(`-# 📥 ${tl(j, "msg_brak")} [${tl(j, "msg_tutaj")}](<${link}>)`);
    linie.push(`-# 🔔 ${tl(j, "msg_stopka")} ${KONCOWKA} ${ZNACZNIK}`);
    const tresc = linie.join("\n");
    return tresc + await podpisz(tresc, UserStore.getCurrentUser()?.id ?? "", odbiorca);
}

// ---------- podpis: zaczepkę może wysłać tylko wtyczka (nie da się jej przepisać ani skopiować na czacie)
// Na końcu wiadomości: 16 niewidzialnych znaków = minuta wysłania, 32 = skrót z nadawcy, odbiorcy, minuty i treści.
// Skopiowana cudza zaczepka nie przejdzie (inny nadawca/odbiorca), przepisana ręcznie też nie (brak podpisu),
// a stara po kwadransie wygasa.
const CYFRY = ["\u200b", "\u200c", "\u200d", "\u2060"];
const SOL = "Poke-for-Vencord|zaczepka|1";
const PODPIS = /[\u200b\u200c\u200d\u2060]{48}$/;
const norm = (t: string) => t.replace(/[\s\u200b-\u200f\u2060-\u2064\ufeff]/g, "");

async function skrot(autor: string, odbiorca: string, minuta: number, tresc: string): Promise<string> {
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${SOL}|${autor}|${odbiorca}|${minuta}|${norm(tresc)}`)));
    let out = "";
    for (let i = 0; i < 8; i++) for (let k = 6; k >= 0; k -= 2) out += CYFRY[(h[i] >> k) & 3];
    return out;
}

async function podpisz(tresc: string, autor: string, odbiorca: string): Promise<string> {
    const minuta = Math.floor(Date.now() / 60000);
    let czas = "";
    for (let i = 15; i >= 0; i--) czas += CYFRY[Math.floor(minuta / 4 ** i) % 4];
    return czas + await skrot(autor, odbiorca, minuta, tresc);
}

async function podpisOk(content: string, autor: string, odbiorca: string, kiedy: number): Promise<boolean> {
    const p = content.match(PODPIS)?.[0];
    if (!p) return false;
    const minuta = [...p.slice(0, 16)].reduce((n, c) => n * 4 + CYFRY.indexOf(c), 0);
    if (Math.abs(minuta - kiedy / 60000) > 15) return false;
    return p.slice(16) === await skrot(autor, odbiorca, minuta, content.slice(0, -48));
}

// ================================================================= media w zaczepce (bez IP loggerów)
// Pokazujemy WYŁĄCZNIE pliki z serwerów Discorda: załączniki (cdn/media.discordapp) i podglądy linków,
// które Discord sam pobrał i podaje przez swój proxy (images-ext-*.discordapp.net). Obcy adres nigdy nie
// jest ładowany automatycznie, więc nikt nie zobaczy twojego IP przez obrazek czy GIF w zaczepce.
const MEDIA_DISCORDA = /^https:\/\/(cdn\.discordapp\.com|media\.discordapp\.net|images-ext-\d+\.discordapp\.net)\//;
const PLIK_KARTY = "poke-card.jpg";
interface Medium { typ: "img" | "video"; url: string; }

function mediaZaczepki(m: any): Medium[] {
    const out: Medium[] = [];
    for (const a of m?.attachments ?? []) {
        if (/^poke-card\.(png|jpg)$/.test(a.filename ?? "")) continue; // karta jest dla osób bez wtyczki
        const url = a.proxy_url ?? a.proxyURL ?? a.url;
        const ct = String(a.content_type ?? a.contentType ?? "");
        if (!url || !MEDIA_DISCORDA.test(url)) continue;
        if (ct.startsWith("image/")) out.push({ typ: "img", url });
        else if (ct.startsWith("video/")) out.push({ typ: "video", url });
    }
    for (const e of m?.embeds ?? []) {
        // tylko obrazki i GIF-y (Tenor/Giphy przychodzą jako „gifv”); podglądy stron (np. nasz baner) pomijamy
        if (e.type === "gifv") {
            const u = e.video?.proxy_url ?? e.video?.proxyURL;
            if (u && MEDIA_DISCORDA.test(u)) out.push({ typ: "video", url: u });
        } else if (e.type === "image") {
            const o = e.image ?? e.thumbnail;
            const u = o?.proxy_url ?? o?.proxyURL;
            if (u && MEDIA_DISCORDA.test(u)) out.push({ typ: "img", url: u });
        }
    }
    return out.filter((x, i) => out.findIndex(y => y.url === x.url) === i).slice(0, 4);
}

// Discord dorabia podglądy GIF-ów po chwili (MESSAGE_UPDATE) — otwarte okienko zaczepki je dociąga.
const sluchaczeAktualizacji = new Map<string, (m: any) => void>();

interface Odczytana { tekst: string; kanal?: string; kod?: string; }

function odczytajWiadomosc(content: string | undefined): Odczytana | null {
    if (!content) return null;
    const linie = content.split("\n");
    const ostatnia = linie[linie.length - 1];
    if (!linie[0].startsWith("👉") || !ostatnia.startsWith("-# 🔔") || !ostatnia.includes(ZNACZNIK)) return null;
    const srodek = linie.slice(1, -1);
    const voice = srodek.find(l => l.startsWith("-# 🔊 <#")) ?? "";
    return {
        // w okienku: sam tekst — bez linii z zaproszeniem i bez gołych linków do GIF-ów (te są w galerii)
        tekst: srodek.filter(l => l.startsWith(">")).map(l => l.replace(/^> ?/, "")).join("\n").trim(),
        kanal: voice.match(/<#(\d{15,21})>/)?.[1],
        kod: voice.match(/discord\.gg\/([\w-]{2,32})/)?.[1],
    };
}

// ---------- baner: obrazek z zaczepką dla osób bez Poke (wygląda jak okienko Poke, ma link do GitHuba)
function wczytajObrazek(src: string): Promise<HTMLImageElement | null> {
    return new Promise(ok => {
        const img = new Image();
        img.crossOrigin = "anonymous"; // awatary z CDN Discorda mają CORS — inaczej canvas nie dałby się zapisać
        img.onload = () => ok(img);
        img.onerror = () => ok(null);
        img.src = src;
        setTimeout(() => ok(null), 4000);
    });
}

function prostokat(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
}

function zawin(g: CanvasRenderingContext2D, tekst: string, szer: number, maks: number): string[] {
    const out: string[] = [];
    for (const akapit of tekst.split("\n")) {
        let linia = "";
        for (const slowo of akapit.split(/\s+/)) {
            const proba = linia ? linia + " " + slowo : slowo;
            if (g.measureText(proba).width > szer && linia) { out.push(linia); linia = slowo; } else linia = proba;
        }
        out.push(linia);
    }
    if (out.length > maks) { out.length = maks; out[maks - 1] = out[maks - 1].replace(/\s*\S*$/, "") + "…"; }
    return out;
}

/** Zmniejsza czcionkę, aż tekst zmieści się w szerokości (nie niżej niż `min` px). */
function dopasuj(g: CanvasRenderingContext2D, tekst: string, szer: number, waga: number, px: number, min: number, font: string) {
    for (; px > min; px -= 1) {
        g.font = `${waga} ${px}px ${font}`;
        if (g.measureText(tekst).width <= szer) return tekst;
    }
    g.font = `${waga} ${min}px ${font}`;
    return zawin(g, tekst, szer, 1)[0];
}

/** Tekst bez znaczników Discorda (do banera): **x** → x, ||spoiler|| → █, <:emoji:id> → :emoji: */
const goly = (t: string) => t
    .replace(/\|\|([^|]+)\|\|/g, (_, x) => "█".repeat(Math.min(12, x.length)))
    .replace(/<a?(:\w+:)\d+>/g, "$1").replace(/<[@#][!&]?\d+>/g, "@…")
    .replace(/(\*\*|__|~~|`|\*|_)/g, "").replace(/^#+\s|^-#\s|^>\s?/gm, "");

/** Adres repozytorium do pokazania na banerze (tylko poprawne „właściciel/nazwa”). */
function adresGithuba(): string {
    const r = settings.store.repo.trim();
    return "github.com/" + (/^[\w.-]{1,39}\/[\w.-]{1,100}$/.test(r) ? r : REPO_DOMYSLNE);
}

/** Wygląd banera dla każdego stylu — te same kolory i charakter co okienko zaczepki (style.css, .vc-poke-t-*). */
interface StylBanera {
    tlo: string; acc: string; acc2: string; tekst: string; szary: string; naPasku: string;
    dymek: string | [string, string]; ramka: string; r: number; mono?: boolean;
    blaski: [number, number, number, string][]; // x, y, promień, kolor
    linie?: [string, "poziome" | "pionowe"]; pasekPelny?: boolean; kwadrat?: boolean; lewaKreska?: boolean;
    przed?: string; po?: string; dymekPrzed?: string; neon?: boolean; tytulTeczowy?: boolean; sciete?: boolean;
}
const SANS = "'gg sans', 'Segoe UI', 'Noto Sans', sans-serif";
const MONO = "'Cascadia Code', 'Cascadia Mono', 'JetBrains Mono', Consolas, monospace";
const STYL_BANERA: Record<Motyw, StylBanera> = {
    poke: {
        tlo: "#17181d", acc: "#ff6a3d", acc2: "#ff3d71", tekst: "#eef0f6", szary: "#a9adb8", naPasku: "#fff",
        dymek: "rgba(255,255,255,.07)", ramka: "rgba(255,255,255,.10)", r: 28,
        blaski: [[200, 150, 620, "rgba(255,106,61,.40)"], [1200, 620, 520, "rgba(255,61,113,.20)"]],
    },
    discord: {
        tlo: "#313338", acc: "#5865f2", acc2: "#5865f2", tekst: "#dbdee1", szary: "#949ba4", naPasku: "#fff",
        dymek: "#2b2d31", ramka: "rgba(255,255,255,.06)", r: 16, pasekPelny: true, blaski: [],
    },
    cyber: {
        tlo: "#070b12", acc: "#00e5ff", acc2: "#ff2bd6", tekst: "#d8fbff", szary: "#6fb7c4", naPasku: "#031015",
        dymek: ["rgba(0,229,255,.10)", "rgba(255,43,214,.08)"], ramka: "rgba(0,229,255,.35)", r: 0, mono: true,
        blaski: [[0, 0, 560, "rgba(0,229,255,.22)"], [1200, 620, 480, "rgba(255,43,214,.16)"]],
        linie: ["rgba(255,255,255,.035)", "poziome"], kwadrat: true, neon: true, sciete: true,
    },
    anime: {
        tlo: "#241a2c", acc: "#ff5fa2", acc2: "#a78bfa", tekst: "#fff0f7", szary: "#f0a8cc", naPasku: "#fff",
        dymek: ["rgba(255,95,162,.18)", "rgba(167,139,250,.18)"], ramka: "rgba(255,95,162,.35)", r: 44,
        blaski: [[1200, 0, 560, "rgba(255,95,162,.35)"], [0, 620, 560, "rgba(167,139,250,.32)"]], po: " ✨",
    },
    terminal: {
        tlo: "#050805", acc: "#33ff66", acc2: "#1fbf4a", tekst: "#b6ffb6", szary: "#2fbf55", naPasku: "#021006",
        dymek: "#081008", ramka: "#1f5f2f", r: 4, mono: true, blaski: [[150, 165, 520, "rgba(51,255,102,.10)"]],
        linie: ["rgba(51,255,102,.05)", "poziome"], pasekPelny: true, kwadrat: true, przed: "> ", dymekPrzed: "$ ",
    },
    vapor: {
        tlo: "#1a1033", acc: "#ff71ce", acc2: "#01cdfe", tekst: "#fbeaff", szary: "#c9a8ff", naPasku: "#fff",
        dymek: ["rgba(185,103,255,.25)", "rgba(1,205,254,.14)"], ramka: "rgba(185,103,255,.45)", r: 22,
        blaski: [[600, -200, 760, "rgba(255,113,206,.30)"]], linie: ["rgba(1,205,254,.07)", "pionowe"], tytulTeczowy: true,
    },
    minimal: {
        tlo: "#313338", acc: "#dbdee1", acc2: "#dbdee1", tekst: "#dbdee1", szary: "#949ba4", naPasku: "#313338",
        dymek: "rgba(0,0,0,0)", ramka: "rgba(255,255,255,.12)", r: 8, pasekPelny: true, lewaKreska: true, blaski: [],
    },
};

async function kartaZaczepki(tekst: string): Promise<File | null> {
    const ja: any = UserStore.getCurrentUser();
    if (!ja) return null;
    const j = jezykWiadomosci();
    const s = STYL_BANERA[motyw()];
    const av = await wczytajObrazek(awatar(ja));
    const rysuj = (zAwatarem: boolean) => {
        const W = 1200, H = 620, c = document.createElement("canvas");
        c.width = W; c.height = H;
        const g = c.getContext("2d")!;
        const font = s.mono ? MONO : SANS;
        const gradient = (x0: number, x1: number, a: string, b: string) => {
            const gr = g.createLinearGradient(x0, 0, x1, 0);
            gr.addColorStop(0, a); gr.addColorStop(1, b);
            return gr;
        };
        // tło (JPG nie ma przezroczystości: tło na całość, rogi zaokrągla Discord)
        g.fillStyle = s.tlo;
        g.fillRect(0, 0, W, H);
        for (const [x, y, r, k] of s.blaski) {
            const bl = g.createRadialGradient(x, y, 0, x, y, r);
            bl.addColorStop(0, k); bl.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = bl; g.fillRect(0, 0, W, H);
        }
        if (s.linie) {
            g.fillStyle = s.linie[0];
            if (s.linie[1] === "poziome") for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
            else for (let x = 0; x < W; x += 40) g.fillRect(x, 0, 1, H);
        }
        if (s.sciete) { // ścięte rogi jak okienko cyber
            const m = 14, k = 34;
            g.beginPath();
            g.moveTo(m, m); g.lineTo(W - m - k, m); g.lineTo(W - m, m + k); g.lineTo(W - m, H - m);
            g.lineTo(m + k, H - m); g.lineTo(m, H - m - k); g.closePath();
            g.strokeStyle = gradient(0, W, s.acc, s.acc2); g.lineWidth = 2; g.stroke();
        }
        // awatar z obwódką
        const cx = 150, cy = 165, r = 86;
        const ksztalt = (pr: number) => {
            g.beginPath();
            if (s.kwadrat) g.roundRect(cx - pr, cy - pr, pr * 2, pr * 2, s.mono ? 4 : 12);
            else g.arc(cx, cy, pr, 0, Math.PI * 2);
        };
        if (s.neon) { g.shadowColor = s.acc; g.shadowBlur = 30; }
        g.fillStyle = gradient(cx - r, cx + r, s.acc, s.acc2);
        ksztalt(r + 9); g.fill();
        g.shadowBlur = 0;
        g.save();
        ksztalt(r); g.clip();
        if (zAwatarem && av) g.drawImage(av, cx - r, cy - r, r * 2, r * 2);
        else {
            g.fillStyle = "#5865f2"; g.fillRect(cx - r, cy - r, r * 2, r * 2);
            g.fillStyle = "#fff"; g.font = `800 84px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle";
            g.fillText((ja.globalName || ja.username || "?")[0].toUpperCase(), cx, cy + 4);
        }
        g.restore();
        g.font = `64px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText("👉", cx + r - 2, cy + r - 6);
        // tytuł
        g.textAlign = "left"; g.textBaseline = "alphabetic";
        let tytul = tl(j, "n_tytul", { name: ja.globalName || ja.username });
        if (s.neon) tytul = tytul.toUpperCase();
        tytul = dopasuj(g, (s.przed ?? "") + tytul + (s.po ?? ""), 870, 800, s.mono ? 52 : 62, 34, font);
        if (s.tytulTeczowy) g.fillStyle = gradient(280, 280 + g.measureText(tytul).width, s.acc, s.acc2);
        else g.fillStyle = s.neon ? s.tekst : "#fff";
        if (s.neon) { g.shadowColor = s.acc; g.shadowBlur = 18; }
        if (s.przed) { // „> ” w kolorze akcentu, reszta zwykłym
            const p = s.przed;
            g.fillStyle = s.acc; g.fillText(p, 280, 160);
            g.fillStyle = s.tekst; g.fillText(tytul.slice(p.length), 280 + g.measureText(p).width, 160);
        } else g.fillText(tytul, 280, 160);
        g.shadowBlur = 0;
        g.fillStyle = s.szary;
        g.font = `500 ${s.mono ? 28 : 32}px ${font}`;
        g.fillText(tl(j, "k_podtytul"), 282, 210);
        // dymek z treścią
        const dy = 280, dh = 170;
        if (s.lewaKreska) {
            g.fillStyle = s.ramka; g.fillRect(60, dy, 5, dh);
        } else {
            prostokat(g, 60, dy, W - 120, dh, s.r);
            g.fillStyle = typeof s.dymek === "string" ? s.dymek : gradient(60, W - 60, s.dymek[0], s.dymek[1]);
            g.fill();
            g.strokeStyle = s.ramka; g.lineWidth = 2; g.stroke();
        }
        g.font = `500 ${s.mono ? 36 : 40}px ${font}`;
        const tresc = goly(tekst.trim()) || tl(j, "n_bezTresci");
        const pocz = s.dymekPrzed ? g.measureText(s.dymekPrzed).width : 0;
        const linie = zawin(g, tresc, W - 200 - pocz, 3);
        const y0 = dy + 85 - (linie.length - 1) * 25;
        if (s.dymekPrzed) { g.fillStyle = s.acc; g.fillText(s.dymekPrzed, 100, y0); }
        g.fillStyle = s.tekst;
        linie.forEach((l, i) => g.fillText(l, 100 + pocz, y0 + i * 50));
        // pasek „pobierz” z adresem na GitHubie
        const py = 484, ph = 96, pr = Math.min(s.r * 1.7, ph / 2);
        prostokat(g, 60, py, W - 120, ph, pr);
        g.fillStyle = s.pasekPelny ? s.acc : gradient(60, W - 60, s.acc, s.acc2);
        if (s.neon) { g.shadowColor = s.acc; g.shadowBlur = 26; }
        g.fill();
        g.shadowBlur = 0;
        g.textBaseline = "middle";
        g.font = `600 ${s.mono ? 21 : 24}px ${font}`;
        const adres = adresGithuba() + " ↗";
        const szerAdresu = Math.min(g.measureText(adres).width, 560);
        // adres w ciemniejszej „pigułce” po prawej, jak przycisk
        const bx = W - 60 - 16 - szerAdresu - 44, bw = szerAdresu + 44;
        prostokat(g, bx, py + 16, bw, ph - 32, Math.min(pr, (ph - 32) / 2));
        g.fillStyle = s.naPasku === "#fff" ? "rgba(0,0,0,.28)" : "rgba(0,0,0,.14)"; g.fill();
        g.fillStyle = s.naPasku;
        g.textAlign = "center";
        g.fillText(zawin(g, adres, 560, 1)[0], bx + bw / 2, py + ph / 2 + 1);
        g.textAlign = "left";
        const cta = dopasuj(g, (s.mono ? "" : "🔔 ") + tl(j, "k_cta"), bx - 60 - 36 - 24, 700, s.mono ? 30 : 32, 20, font);
        g.fillText(cta, 96, py + ph / 2 + 1);
        return c;
    };
    const naPlik = (c: HTMLCanvasElement) => new Promise<Blob | null>(ok => { try { c.toBlob(ok, "image/jpeg", 0.88); } catch { ok(null); } });
    try {
        const blob = await naPlik(rysuj(true)) ?? await naPlik(rysuj(false));
        return blob ? new File([blob], PLIK_KARTY, { type: "image/jpeg" }) : null;
    } catch (e) {
        logger.warn("Nie udało się narysować banera", e);
        return null;
    }
}

// ================================================================= dźwięk
let audio: HTMLAudioElement | null = null;
const BCP47: Record<Jezyk, string> = { pl: "pl-PL", en: "en-US", de: "de-DE", es: "es-ES", fr: "fr-FR", uk: "uk-UA", ja: "ja-JP" };

// style z poprzednich wersji wtyczki → obecne (żeby zapisane ustawienie nie skończyło się samym dzwonkiem)
const STARE_STYLE: Record<string, Styl> = {
    klasyczna: "woman", mamuska: "woman2", klasyczny: "man", uwodzicielski: "woman2", uwu: "woman", slodka: "woman",
    slodki: "man", babcia: "woman", sierzant: "man", robot: "man", demon: "man", tatusek: "man"
};

/** Styl do zagrania: losowy → któryś z głosów, stare nazwy → obecne. */
function wybierzStyl(styl: string): Styl | "chime" {
    if (styl === "chime" || styl === "dzwonek") return "chime";
    if (styl === "random" || styl === "losowy") return STYLE[Math.floor(Math.random() * STYLE.length)];
    return STARE_STYLE[styl] ?? ((STYLE as readonly string[]).includes(styl) ? styl as Styl : "woman");
}

function klip(jezyk: Jezyk, styl: Styl | "chime"): string {
    if (styl === "chime") return GLOSY.chime;
    if (styl === "anime") return GLOSY.ja_anime ?? GLOSY.chime; // japońska kwestia, w każdym języku ta sama
    return GLOSY[`${jezyk}_${styl}`] ?? GLOSY[`en_${styl}`] ?? GLOSY.chime;
}

// ---------- własne dźwięki: plik użytkownika zamiast wbudowanego głosu (osobno dla każdego głosu i dzwonka)
// Trzymane lokalnie w IndexedDB (DataStore Vencorda), nigdzie nie są wysyłane.
const KLUCZ_DZWIEKU = (styl: string) => `Zaczepki_dzwiek_${styl}`;
const MAKS_DZWIEK = 3 * 1024 * 1024;
const wlasneNazwy = new Map<string, string>(); // styl → nazwa pliku (do pokazania w ustawieniach)

async function wlasnyDzwiek(styl: string): Promise<Blob | undefined> {
    try {
        const w = await DataStore.get<{ nazwa: string; plik: Blob; }>(KLUCZ_DZWIEKU(styl));
        if (w?.plik) wlasneNazwy.set(styl, w.nazwa);
        return w?.plik;
    } catch {
        return undefined;
    }
}

function czytaj(tekst: string | undefined) {
    if (!tekst || !settings.store.czytajTresc || !("speechSynthesis" in window)) return;
    const j = jezykGlosu();
    const u = new SpeechSynthesisUtterance(tekst);
    u.lang = BCP47[j];
    u.voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(j)) ?? null;
    u.volume = Math.min(1, settings.store.glosnosc / 100);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
}

let ostatnieUrl: string[] = [];
let numerOdtwarzania = 0;
/** Gra głos (albo dzwonek). Przy „Dzwonek przed głosem” najpierw krótki dzwonek, zaraz po nim głos.
 *  `stylNa` = podgląd konkretnego dźwięku w ustawieniach — wtedy bez dzwonka przed. */
async function zagraj(tekst?: string, stylNa?: string) {
    const s = settings.store;
    const ten = ++numerOdtwarzania;
    audio?.pause();
    ostatnieUrl.forEach(u => URL.revokeObjectURL(u));
    ostatnieUrl = [];
    const styl = wybierzStyl(stylNa ?? s.styl);
    const zrodlo = async (st: Styl | "chime") => {
        const wlasny = await wlasnyDzwiek(st);
        if (!wlasny) return `data:audio/ogg;base64,${klip(jezykGlosu(), st)}`;
        const url = URL.createObjectURL(wlasny);
        ostatnieUrl.push(url);
        return url;
    };
    const kolejka = s.dzwonekPrzed && !stylNa && styl !== "chime" ? [await zrodlo("chime"), await zrodlo(styl)] : [await zrodlo(styl)];
    if (ten !== numerOdtwarzania) return; // w międzyczasie przyszła nowa zaczepka
    let i = 0;
    const graj = () => {
        audio = new Audio(kolejka[i]);
        audio.volume = Math.max(0, Math.min(1, s.glosnosc / 100));
        audio.onended = () => (++i < kolejka.length && ten === numerOdtwarzania ? graj() : czytaj(tekst));
        audio.play().catch(e => {
            logger.warn("Nie udało się odtworzyć dźwięku", e);
            czytaj(tekst);
        });
    };
    graj();
}

function WlasneDzwieki() {
    const [, odswiez] = useState(0);
    useEffect(() => { Promise.all([...STYLE, "chime"].map(wlasnyDzwiek)).then(() => odswiez(x => x + 1)); }, []);
    const ustaw = async (styl: string, plik: File | undefined) => {
        if (!plik) return;
        if (!plik.type.startsWith("audio/") || plik.size > MAKS_DZWIEK) {
            showToast({ text: T("e_plik"), variant: "critical" });
            return;
        }
        await DataStore.set(KLUCZ_DZWIEKU(styl), { nazwa: plik.name, plik });
        wlasneNazwy.set(styl, plik.name);
        odswiez(x => x + 1);
        zagraj("", styl);
    };
    const usun = async (styl: string) => {
        await DataStore.del(KLUCZ_DZWIEKU(styl));
        wlasneNazwy.delete(styl);
        odswiez(x => x + 1);
    };
    // na liście tylko podmienione dźwięki; wbudowanych nie ma po co pokazywać
    const wszystkie = [...STYLE, "chime"] as string[];
    const podmienione = wszystkie.filter(st => wlasneNazwy.has(st));
    const wolne = wszystkie.filter(st => !wlasneNazwy.has(st));
    const [cel, setCel] = useState<string>(wolne[0] ?? "");
    const wybrany = wolne.includes(cel) ? cel : wolne[0];
    return (
        <section>
            <Heading className={Margins.bottom8}>{T("s_wlasne")}</Heading>
            <Paragraph className={Margins.bottom8}>{T("d_wlasne")}</Paragraph>
            {podmienione.map(styl => (
                <div key={styl} className="vc-zaczepki-wlasny">
                    <span className="vc-zaczepki-wlasny-nazwa">
                        <b>{T(`st_${styl}` as Klucz)}</b>
                        <small>🎵 {wlasneNazwy.get(styl)}</small>
                    </span>
                    <Button size="small" variant="secondary" onClick={() => zagraj("", styl)}>▶</Button>
                    <Button size="small" variant="dangerSecondary" onClick={() => usun(styl)}>{T("b_przywroc")}</Button>
                </div>
            ))}
            {wybrany && (
                <div className="vc-zaczepki-wlasny vc-zaczepki-dodaj">
                    <span className="vc-zaczepki-wlasny-nazwa"><b>{T("w_podmien")}</b></span>
                    <select className="vc-zaczepki-select" value={wybrany} onChange={e => setCel(e.currentTarget.value)}>
                        {wolne.map(st => <option key={st} value={st}>{T(`st_${st}` as Klucz)}</option>)}
                    </select>
                    <label className="vc-zaczepki-zalacz">
                        {T("b_wybierz")}
                        <input type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.opus,.webm" hidden onChange={e => { ustaw(wybrany, e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} />
                    </label>
                </div>
            )}
        </section>
    );
}

function trzes() {
    const el = document.documentElement;
    el.classList.remove("vc-zaczepki-trzes");
    void el.offsetWidth; // restart animacji
    el.classList.add("vc-zaczepki-trzes");
    setTimeout(() => el.classList.remove("vc-zaczepki-trzes"), 900);
}

// ================================================================= kto może zaczepiać
async function czyMoze(id: string): Promise<boolean> {
    const s = settings.store;
    if (lista(s.zablokowani).includes(id) || RelationshipStore.isBlocked(id)) return false;
    if (lista(s.dozwoleni).includes(id)) return true;

    // jak na TS: oboje na voice na tym samym serwerze, ale na różnych kanałach
    if (s.tylkoInnyKanalVoice && !naInnymKanaleVoice(id)) return false;

    const znajomy = RelationshipStore.isFriend(id);
    if (znajomy && s.odZnajomych) return true;
    if (!znajomy && s.odNieznajomych) return true;
    if (s.odSerwerow && await zeWspolnegoSerwera(id)) return true;
    return false;
}

/** Kanał voice osoby i serwer tego kanału (stan voice z Discorda nie zawiera serwera, więc bierzemy go z kanału). */
function voiceOsoby(id: string): { kanal: string; serwer: string; } | null {
    const ja = UserStore.getCurrentUser()?.id;
    const kanalId = (id === ja ? SelectedChannelStore.getVoiceChannelId() : null) ?? VoiceStateStore.getVoiceStateForUser(id)?.channelId;
    const kanal: any = kanalId ? ChannelStore.getChannel(kanalId) : null;
    return kanal?.guild_id ? { kanal: kanal.id, serwer: kanal.guild_id } : null;
}

function naInnymKanaleVoice(id: string): boolean {
    const ja = UserStore.getCurrentUser()?.id;
    if (!ja) return false;
    const moj = voiceOsoby(ja), jego = voiceOsoby(id);
    return !!(moj && jego && moj.serwer === jego.serwer && moj.kanal !== jego.kanal);
}

async function zeWspolnegoSerwera(id: string): Promise<boolean> {
    const wybrane = lista(settings.store.serwery);
    const pasuje = (g: string) => !wybrane.length || wybrane.includes(g);
    // najpierw to, co Discord ma w pamięci…
    const serwery = wybrane.length ? wybrane : Object.keys(GuildStore.getGuilds());
    if (serwery.some(g => GuildMemberStore.isMember(g, id))) return true;
    // …a jak nie wie, to pytamy o wspólne serwery z profilu
    try {
        if (!UserProfileStore.getMutualGuilds(id)) await fetchUserProfile(id);
        return (UserProfileStore.getMutualGuilds(id) ?? []).some(m => pasuje(m.guild.id));
    } catch {
        return false;
    }
}

// ================================================================= stare ustawienie „kto” → przełączniki
function przeniesStareUstawienia() {
    // ustawienia zapisane pod starą nazwą wtyczki „Zaczepki” → „Poke” (raz)
    const wszystkie = PlainSettings.plugins as any;
    const stare = wszystkie?.[STARA_NAZWA];
    if (stare && !plain()._przeniesioneZeStarej) {
        for (const [k, v] of Object.entries(stare)) if (k !== "enabled" && k in settings.def) (settings.store as any)[k] = v;
        (settings.store as any)._przeniesioneZeStarej = true;
    }
    const p = plain();
    // stare adresy repozytorium (Zaczepki / Poke) → Poke-for-Vencord
    if (p.repo === "Yasaiek/Zaczepki" || p.repo === "Yasaiek/Poke") settings.store.repo = REPO_DOMYSLNE;
    // nazwy głosów sprzed 1.4.0 (klasyczna, dzwonek, losowy…) → obecne (woman, chime, random…)
    if (typeof p.styl === "string" && !(STYLE as readonly string[]).includes(p.styl) && p.styl !== "chime" && p.styl !== "random") {
        settings.store.styl = p.styl === "losowy" ? "random" : wybierzStyl(p.styl);
    }
    if (typeof p.kto !== "string") return;
    const s = settings.store;
    const tryb = p.kto as string;
    s.odZnajomych = tryb !== "lista";
    s.odSerwerow = tryb === "wszyscy" || tryb === "znajomiSerwery";
    s.odNieznajomych = tryb === "wszyscy";
    delete p.kto;
}

// ================================================================= autoaktualizacja z GitHuba
const nowsza = (a: string, b: string) => {
    const x = a.split(".").map(Number), y = b.split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
    return false;
};

let aktualizujeSie = false;
let czasAktualizacji: ReturnType<typeof setTimeout> | undefined;
/** Zwraca tekst do pokazania; przy `reczne` pokazuje też „masz najnowszą”. */
async function sprawdzAktualizacje(reczne = false): Promise<string> {
    if (aktualizujeSie) return "";
    const repo = settings.store.repo.trim() || REPO_DOMYSLNE;
    try {
        const zdalna = await Native.wersjaZdalna(repo);
        if (!nowsza(zdalna, WERSJA)) {
            const msg = T("u_brak", { v: WERSJA });
            if (reczne) showToast({ text: msg, variant: "success" });
            return msg;
        }
        aktualizujeSie = true;
        showToast({ text: T("u_nowa", { v: zdalna }) });
        await Native.aktualizuj(repo);
        const msg = T("u_gotowe", { v: zdalna });
        showNotification({
            title: "Poke",
            body: msg,
            permanent: true,
            onClick: () => (window as any).DiscordNative?.app?.relaunch?.(),
        });
        return msg;
    } catch (e: any) {
        logger.error("Aktualizacja nie wyszła", e);
        const msg = T("u_blad", { e: String(e?.message ?? e) });
        if (reczne) showToast({ text: msg, variant: "critical" });
        return msg;
    } finally {
        aktualizujeSie = false;
    }
}

// ================================================================= kto ma Poke (żeby nie wysyłać mu karty-obrazka)
// Wiemy to, gdy ktoś przysłał nam podpisaną zaczepkę albo potwierdził naszą reakcją 👀. Zapisane lokalnie.
const REAKCJA = "👀";
const KLUCZ_MA_POKE = "Poke_maPoke";
const maPoke = new Map<string, number>();
const mojeZaczepki = new Map<string, string>(); // id wiadomości → komu ją wysłałem (do potwierdzeń)

function oznaczPoke(id: string) {
    const bylo = maPoke.has(id);
    maPoke.set(id, Date.now());
    if (!bylo) DataStore.set(KLUCZ_MA_POKE, Object.fromEntries(maPoke)).catch(() => { });
}

/** Moja wysłana zaczepka (MESSAGE_CREATE): zapamiętujemy, żeby rozpoznać 👀 od odbiorcy. */
function zapamietajMoja(message: any) {
    if (message?.author?.id !== UserStore.getCurrentUser()?.id || !odczytajWiadomosc(message.content)) return;
    const kanal: any = ChannelStore.getChannel(message.channel_id);
    const do_ = kanal?.type === 1 ? (kanal.getRecipientId?.() ?? kanal.recipients?.[0]) : null;
    if (!do_) return;
    mojeZaczepki.set(message.id, do_);
    if (mojeZaczepki.size > 200) mojeZaczepki.delete(mojeZaczepki.keys().next().value!);
}

function potwierdzenie({ messageId, userId, emoji }: { messageId: string; userId: string; emoji?: { name?: string; }; }) {
    if (emoji?.name !== REAKCJA || mojeZaczepki.get(messageId) !== userId) return;
    mojeZaczepki.delete(messageId);
    oznaczPoke(userId);
    showToast({ text: T("w_odebral", { name: nazwaUzytkownika(userId) }), variant: "success" });
}

// ================================================================= odbieranie
const ostatnioOdebrane = new Map<string, number>();
const ostatnioWyslane = new Map<string, number>();

function awatar(autor: any): string {
    const u: any = UserStore.getUser(autor.id);
    if (u?.getAvatarURL) return u.getAvatarURL(undefined, 128);
    return autor.avatar
        ? `https://cdn.discordapp.com/avatars/${autor.id}/${autor.avatar}.png?size=128`
        : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(autor.id) >> 22n) % 6n)}.png`;
}

async function odbierz(message: any) {
    const s = settings.store;
    if (!s.odbieranie) return;
    const zaczepka = odczytajWiadomosc(message?.content);
    if (!zaczepka) return;

    const ja = UserStore.getCurrentUser();
    const autor = message.author;
    if (!ja || !autor || autor.id === ja.id || autor.bot) return;
    // tylko zaczepki wysłane wtyczką: przepisana albo skopiowana wiadomość nie ma ważnego podpisu
    if (!await podpisOk(message.content, autor.id, ja.id, Date.parse(message.timestamp) || Date.now())) {
        logger.info("Wiadomość wygląda jak zaczepka, ale nie ma ważnego podpisu — pomijam", autor.id);
        return;
    }
    oznaczPoke(autor.id); // podpisana zaczepka = ta osoba ma Poke

    // tylko prywatne DM-ki 1 na 1 — żadnych zaczepek przez kanały serwera ani grupy
    const kanal: any = ChannelStore.getChannel(message.channel_id);
    if (!kanal || kanal.type !== 1) return;

    const teraz = Date.now();
    if (teraz - (ostatnioOdebrane.get(autor.id) ?? 0) < s.odstepOdbierania * 1000) return;
    if (!await czyMoze(autor.id)) return;
    ostatnioOdebrane.set(autor.id, teraz);

    const dnd = PresenceStore.getStatus(ja.id) === "dnd";
    if (dnd && s.dnd === "ignoruj") return;

    const j = jezykPowiadomien();
    const nazwa = autor.global_name || autor.globalName || autor.username;
    const tytul = tl(j, "n_tytul", { name: nazwa });

    // 👀 pod zaczepką: nadawca wie, że dotarła (i że mam Poke)
    if (s.potwierdzaj) {
        RestAPI.put({ url: `/channels/${message.channel_id}/messages/${message.id}/reactions/${encodeURIComponent(REAKCJA)}/@me` })
            .catch(e => logger.warn("Nie udało się potwierdzić zaczepki", e));
    }

    if (s.dzwiek && !(dnd && s.dnd === "cicho")) zagraj(zaczepka.tekst);
    if (s.trzesienie) trzes();
    if (s.okno) pokazOdebrana(autor, nazwa, zaczepka, message);
    if (s.powiadomienie && !document.hasFocus()) {
        showNotification({
            title: tytul,
            body: zaczepka.tekst || tl(j, "n_bezTresci"),
            icon: awatar(autor),
            onClick: () => openPrivateChannel(autor.id),
        });
        (window as any).DiscordNative?.window?.flashFrame?.(true);
    }
}

function pokazOdebrana(autor: any, nazwa: string, z: Odczytana, message: any) {
    const klucz = "vc-zaczepka-" + autor.id;
    closeModal(klucz);
    openModal(props => <OknoOdebranej modalProps={props} autor={autor} nazwa={nazwa} z={z} message={message} />, { modalKey: klucz });
}

/** Tekst zaczepki z formatowaniem Discorda (pogrubienia, emoji, spoilery…). Linki są tylko do kliknięcia. */
const sformatuj = (tekst: string, message?: any) =>
    Parser.parse(tekst, true, { channelId: message?.channel_id, messageId: message?.id, allowLinks: true, allowEmojiLinks: true });

function Galeria({ media }: { media: Medium[]; }) {
    if (!media.length) return null;
    return (
        <div className={"vc-poke-media vc-poke-media-" + Math.min(media.length, 2)}>
            {media.map(m => m.typ === "video"
                ? <video key={m.url} src={m.url} autoPlay loop muted playsInline />
                : <img key={m.url} src={m.url} alt="" loading="lazy" />)}
        </div>
    );
}

/** Pasek motywów pod nagłówkiem (ikonka 🎨 w rogu okienka) — zmiana od razu, bez wchodzenia w ustawienia. */
function PasekMotywow() {
    const { motyw: m } = settings.use(["motyw"]);
    return (
        <div className="vc-poke-pal">
            {MOTYWY.map(x => (
                <button key={x} type="button" className={x === motyw(m) ? "on" : ""} onClick={() => { settings.store.motyw = x; }}>
                    <i style={{ background: KOLOR_MOTYWU[x] }} />{T(`mt_${x}` as Klucz)}
                </button>
            ))}
        </div>
    );
}

function Naglowek({ obrazek, tytul, podtytul, zamknij, reka }: { obrazek?: string; tytul: string; podtytul?: string; zamknij?: () => void; reka?: boolean; }) {
    const [paleta, setPaleta] = useState(false);
    return (
        <>
        <div className="vc-poke-head">
            <div className="vc-poke-av">
                {obrazek ? <img src={obrazek} alt="" /> : <span className="vc-poke-av-x">👉</span>}
                {reka && <span className="vc-poke-hand">👉</span>}
            </div>
            <div className="vc-poke-ht">
                <b>{tytul}</b>
                {podtytul && <span>{podtytul}</span>}
            </div>
            {zamknij && <button type="button" className={"vc-poke-x" + (paleta ? " on" : "")} title={T("s_motyw")} aria-label={T("s_motyw")} onClick={() => setPaleta(x => !x)}>🎨</button>}
            {zamknij && <button type="button" className="vc-poke-x" aria-label="Close" onClick={zamknij}>✕</button>}
        </div>
        {paleta && <PasekMotywow />}
        </>
    );
}

interface Przycisk { text: string; onClick: () => void; glowny?: boolean; wylaczony?: boolean; }
const Przyciski = ({ lista, lewo }: { lista: Przycisk[]; lewo?: any; }) => (
    <div className="vc-poke-foot">
        {lewo && <span className="vc-poke-foot-hint">{lewo}</span>}
        {lista.map(p => (
            <button key={p.text} type="button" disabled={p.wylaczony} className={"vc-poke-btn" + (p.glowny ? " pri" : "")} onClick={p.onClick}>{p.text}</button>
        ))}
    </div>
);

// stare okienko Discorda (jak w DMLoggerze): samo tło i animacja, w środku wszystko nasze
const ModalRoot = StaryModalRoot as unknown as (p: any) => any;

// wejście na kanał voice tak, jakby się go kliknęło (ta sama funkcja, której używa Discord)
const AkcjeVoice = findByPropsLazy("selectVoiceChannel");

function OknoOdebranej({ modalProps, autor, nazwa, z, message }: { modalProps: RenderModalProps; autor: any; nazwa: string; z: Odczytana; message: any; }) {
    const j = jezykPowiadomien();
    const zamknij = modalProps.onClose;
    const { motyw: m } = settings.use(["motyw"]);
    // zaproszenie: na kanał, który już widzisz (jesteś na serwerze) albo przez zaproszenie na serwer
    const kanalVoice: any = z.kanal ? ChannelStore.getChannel(z.kanal) : null;
    const naKanal = kanalVoice?.guild_id ? { nazwa: "#" + kanalVoice.name, serwer: GuildStore.getGuild(kanalVoice.guild_id)?.name ?? "" } : null;
    const naSerwer = !naKanal && z.kod ? z.kod : null;
    const dolacz = async () => {
        zamknij();
        try {
            if (naKanal) return AkcjeVoice.selectVoiceChannel(z.kanal);
            if (naSerwer && await openInviteModal(naSerwer) && z.kanal && await czekajNaKanal(z.kanal)) AkcjeVoice.selectVoiceChannel(z.kanal);
        } catch (e) {
            logger.error("Nie udało się wejść na kanał", e);
            showToast({ text: T("w_blad"), variant: "critical" });
        }
    };
    const [media, setMedia] = useState<Medium[]>(() => mediaZaczepki(message));
    useEffect(() => {
        if (!message?.id) return;
        sluchaczeAktualizacji.set(message.id, m => setMedia(stare => {
            const nowe = mediaZaczepki(m);
            return [...stare, ...nowe.filter(n => !stare.some(s => s.url === n.url))].slice(0, 4);
        }));
        return () => void sluchaczeAktualizacji.delete(message.id);
    }, [message?.id]);
    const otworz = { text: tl(j, "n_otworz"), onClick: () => { zamknij(); openPrivateChannel(autor.id); } };
    return (
        <ModalRoot {...modalProps} size={media.length ? ModalSize.MEDIUM : ModalSize.SMALL} className={"vc-poke-root " + klasaOkna(m)}>
            <div className="vc-poke-shine" />
            <Naglowek obrazek={awatar(autor)} tytul={tl(j, "n_tytul", { name: nazwa })} podtytul={new Date().toLocaleTimeString(j, { hour: "2-digit", minute: "2-digit" })} zamknij={zamknij} reka />
            <div className="vc-poke-body">
                {(z.tekst || !media.length) && (
                    <div className="vc-poke-bubble">{z.tekst ? sformatuj(z.tekst, message) : <span className="vc-poke-empty">{tl(j, "n_bezTresci")}</span>}</div>
                )}
                <Galeria media={media} />
                {(naKanal || naSerwer) && (
                    <div className="vc-poke-invite">
                        <span className="vc-poke-invite-ic">🔊</span>
                        <div>
                            <b>{naKanal ? tl(j, "n_zaprasza", { name: nazwa, kanal: naKanal.nazwa }) : tl(j, "n_zaprosSerwer", { name: nazwa })}</b>
                            <small>{naKanal ? naKanal.serwer : "discord.gg/" + naSerwer}</small>
                        </div>
                    </div>
                )}
            </div>
            <Przyciski lista={naKanal || naSerwer ? [
                otworz,
                { text: tl(j, "n_nieTeraz"), onClick: zamknij },
                { text: "🔊 " + tl(j, "n_dolacz"), onClick: dolacz, glowny: true },
            ] : [
                otworz,
                { text: tl(j, "n_oddaj"), onClick: () => { zamknij(); otworzWysylanie(autor.id); } },
                { text: tl(j, "n_ok"), onClick: zamknij, glowny: true },
            ]} />
        </ModalRoot>
    );
}

/** Podgląd wyglądu w ustawieniach — zmienia się od razu razem z wybranym motywem. */
function PodgladMotywu() {
    const { motyw: m } = settings.use(["motyw"]);
    const j = jezykPowiadomien();
    const ja: any = UserStore.getCurrentUser();
    return (
        <section>
            <Heading className={Margins.bottom8}>{T("s_podgladMotywu")}</Heading>
            <div className={klasaOkna(m) + " vc-poke-mini"}>
                <div className="vc-poke-shine" />
                <Naglowek obrazek={ja ? awatar(ja) : undefined} tytul={tl(j, "n_tytul", { name: "jpdidi" })} podtytul="21:37" reka />
                <div className="vc-poke-body">
                    <div className="vc-poke-bubble">{T("p_przyklad")}</div>
                    <div className="vc-poke-invite">
                        <span className="vc-poke-invite-ic">🔊</span>
                        <div><b>{tl(j, "n_zaprasza", { name: "jpdidi", kanal: "#granie" })}</b><small>Poke</small></div>
                    </div>
                </div>
                <Przyciski lista={[
                    { text: tl(j, "n_nieTeraz"), onClick: () => { } },
                    { text: "🔊 " + tl(j, "n_dolacz"), onClick: () => { }, glowny: true },
                ]} />
            </div>
            <Button size="small" className={Margins.top8} onClick={() => {
                if (!ja) return;
                pokazOdebrana({ id: ja.id, avatar: ja.avatar, username: "jpdidi" }, "jpdidi", { tekst: T("p_przyklad") }, null);
                if (settings.store.trzesienie) trzes();
            }}>{T("b_pokazPrzyklad")}</Button>
        </section>
    );
}

// ================================================================= wysyłanie
const pozostalo = (id: string) =>
    Math.max(0, Math.ceil(((ostatnioWyslane.get(id) ?? 0) + settings.store.odstepWysylania * 1000 - Date.now()) / 1000));

const nazwaUzytkownika = (id: string) => {
    const u: any = UserStore.getUser(id);
    return u?.globalName || u?.username || id;
};

async function idDm(userId: string): Promise<string> {
    const jest = ChannelStore.getDMFromUserId(userId);
    if (jest) return jest;
    const { body } = await RestAPI.post({ url: "/users/@me/channels", body: { recipients: [userId] } });
    return body.id;
}

/** Kanał voice na serwerze, na którym teraz jestem (rozmowy w DM się nie liczą). */
function mojKanal(): { id: string; nazwa: string; serwerId: string; serwer: string; } | null {
    const ja = UserStore.getCurrentUser()?.id;
    const v = ja ? voiceOsoby(ja) : null;
    if (!v) return null;
    const kanal: any = ChannelStore.getChannel(v.kanal);
    return { id: v.kanal, nazwa: "#" + (kanal?.name ?? v.kanal), serwerId: v.serwer, serwer: GuildStore.getGuild(v.serwer)?.name ?? "" };
}

const jestNaSerwerze = (userId: string, serwer: string) =>
    GuildMemberStore.isMember(serwer, userId) || !!UserProfileStore.getMutualGuilds(userId)?.some(m => m.guild.id === serwer);

/** Zaproszenie do wysłania: sam kanał, a gdy tej osoby nie ma na serwerze — także zaproszenie Discorda (24 h). */
async function zaproszenieNa(userId: string, kanalId: string): Promise<{ kanal: string; kod?: string; } | null> {
    const k: any = ChannelStore.getChannel(kanalId);
    if (!k?.guild_id) return null;
    if (!jestNaSerwerze(userId, k.guild_id)) await fetchUserProfile(userId).catch(() => { });
    if (jestNaSerwerze(userId, k.guild_id)) return { kanal: kanalId };
    try {
        const { body } = await RestAPI.post({ url: `/channels/${kanalId}/invites`, body: { max_age: 86400, max_uses: 0, temporary: false } });
        return body?.code ? { kanal: kanalId, kod: body.code } : null;
    } catch (e) {
        logger.warn("Nie udało się utworzyć zaproszenia", e);
        showToast({ text: T("w_bladZapr"), variant: "critical" });
        return null;
    }
}

async function czekajNaKanal(id: string): Promise<boolean> {
    for (let i = 0; i < 40 && !ChannelStore.getChannel(id); i++) await new Promise(r => setTimeout(r, 100));
    return !!ChannelStore.getChannel(id);
}

/** kanal: undefined = według ustawienia (szybka zaczepka, /poke), null = bez zaproszenia. */
async function zaczep(userId: string, tekst: string, pliki: File[] = [], opcje: { kanal?: string | null; gify?: string[]; } = {}): Promise<boolean> {
    if (userId === UserStore.getCurrentUser()?.id) {
        showToast({ text: T("w_siebie"), variant: "critical" });
        return false;
    }
    const s = pozostalo(userId);
    if (s > 0) {
        showToast({ text: T("w_odczekaj", { s }), variant: "critical" });
        return false;
    }

    ostatnioWyslane.set(userId, Date.now());
    try {
        const kanalVoice = opcje.kanal === undefined ? (settings.store.zapraszajNaKanal ? mojKanal()?.id : null) : opcje.kanal;
        const zapr = kanalVoice ? await zaproszenieNa(userId, kanalVoice) : null;
        const kanal = await idDm(userId);
        const gotowy = await czekajNaKanal(kanal);
        // baner-obrazek tylko dla kogoś, o kim nie wiemy, że ma Poke — kto ma, dostaje sam tekst, od razu
        const zBanerem = gotowy && settings.store.banerDlaNowych && !maPoke.has(userId);
        if (zBanerem || pliki.length) showToast({ text: T("w_wysylam", { name: nazwaUzytkownika(userId) }) });
        const baner = zBanerem ? await kartaZaczepki(tekst) : null;
        const content = await zbudujWiadomosc(tekst, userId, { kanal: zapr?.kanal, kod: zapr?.kod, gify: opcje.gify });
        const wszystkie = baner ? [baner, ...pliki] : pliki;
        if (gotowy) {
            // obrazki/GIF-y lecą jako zwykłe załączniki Discorda (te same, co przy wklejaniu na czat)
            const extra: any = wszystkie.length
                ? { attachmentsToUpload: wszystkie.map(f => new CloudUpload({ file: f, platform: CloudUploadPlatform.WEB } as any, kanal)) }
                : {};
            await sendMessage(kanal, { content }, true, extra);
        } else if (!pliki.length) {
            await RestAPI.post({ url: Constants.Endpoints.MESSAGES(kanal), body: { content } });
        } else throw new Error("DM channel not ready");
        showToast({ text: T("w_wyslano", { name: nazwaUzytkownika(userId) }), variant: "success" });
        return true;
    } catch (e) {
        ostatnioWyslane.delete(userId);
        logger.error("Nie udało się wysłać zaczepki", e);
        showToast({ text: T("w_blad"), variant: "critical" });
        return false;
    }
}

function otworzWysylanie(userId: string) {
    openModal(props => <OknoWysylania modalProps={props} userId={userId} />);
}

// ---------- ulubione GIF-y z Discorda (te z gwiazdką w wyborze GIF-ów na czacie)
interface Gif { url: string; src: string; wideo: boolean; }
function ulubioneGify(): Gif[] {
    try { UserSettingsActionCreators.FrecencyUserSettingsActionCreators?.loadIfNecessary?.(); } catch { /* jeszcze nie wczytane */ }
    const gify = (UserSettingsProtoStore as any)?.frecencyWithoutFetchingLatest?.favoriteGifs?.gifs ?? {};
    return Object.entries<any>(gify)
        .map(([url, g]) => ({ url, src: g?.src || url, wideo: g?.format === 2 || /\.(mp4|webm)(\?|$)/i.test(g?.src ?? ""), kolejnosc: Number(g?.order ?? 0) }))
        .filter(g => /^https:\/\//.test(g.url) && /^https:\/\//.test(g.src))
        .sort((a, b) => b.kolejnosc - a.kolejnosc)
        .slice(0, 80);
}

// ---------- przeglądarka GIF-ów jak w Discordzie: szukaj, ★ ulubione, na czasie, kategorie
// Wyniki idą przez API Discorda (to samo, z którego korzysta jego wybór GIF-ów), wysyłamy link — Discord robi z niego GIF-a.
const jezykGifow = () => (navigator.language || "en-US");
const naGif = (g: any): Gif | null => {
    const url = g?.url, src = g?.src ?? g?.gif_src;
    return typeof url === "string" && typeof src === "string" && /^https:\/\//.test(url) && /^https:\/\//.test(src)
        ? { url, src, wideo: /\.(mp4|webm)(\?|$)/i.test(src) } : null;
};

async function gifyZApi(sciezka: string, q: Record<string, string> = {}): Promise<any> {
    const { body } = await RestAPI.get({ url: sciezka, query: { provider: "tenor", media_format: "mp4", locale: jezykGifow(), ...q } });
    return body;
}

/** Podgląd GIF-a, który gra tylko wtedy, gdy jest widać — poza widokiem wideo jest usuwane (inaczej dziesiątki
 *  naraz odtwarzanych GIF-ów zatykają Discorda, tak jak robi to też jego własny wybór GIF-ów). */
function PodgladGifa({ src }: { src?: string; }) {
    const ref = useRef<HTMLDivElement>(null);
    const [widac, setWidac] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const io = new IntersectionObserver(([w]) => setWidac(w.isIntersecting), { rootMargin: "40px" });
        io.observe(el);
        return () => io.disconnect();
    }, []);
    return (
        <div ref={ref} className="vc-poke-gifmedia">
            {widac && src && (/\.(mp4|webm)(\?|$)/i.test(src)
                ? <video src={src} autoPlay loop muted playsInline disablePictureInPicture />
                : <img src={src} alt="" decoding="async" />)}
        </div>
    );
}

const NA_RAZ = 24; // tyle GIF-ów na start, kolejne doładowują się przy przewijaniu

type Widok = { typ: "start"; } | { typ: "ulubione"; } | { typ: "trendy"; } | { typ: "szukaj"; fraza: string; };

function PrzegladarkaGifow({ wybrane, przelacz }: { wybrane: Gif[]; przelacz: (g: Gif) => void; }) {
    const [widok, setWidok] = useState<Widok>({ typ: "start" });
    const [fraza, setFraza] = useState("");
    const [lista, setLista] = useState<Gif[]>([]);
    const [kategorie, setKategorie] = useState<{ nazwa: string; src: string; }[]>([]);
    const [pierwszyTrend, setPierwszyTrend] = useState("");
    const [laduje, setLaduje] = useState(false);
    const [ulubione] = useState(ulubioneGify);
    const [ile, setIle] = useState(NA_RAZ);

    useEffect(() => {
        gifyZApi("/gifs/trending").then(b => {
            setKategorie((b?.categories ?? []).filter((k: any) => k?.name && /^https:\/\//.test(k?.src ?? "")).map((k: any) => ({ nazwa: k.name, src: k.src })));
            setPierwszyTrend(b?.gifs?.[0]?.src ?? "");
        }).catch(e => logger.warn("GIF-y: trendy", e));
    }, []);

    // wpisywanie w szukajkę: szukamy po chwili przerwy
    useEffect(() => {
        const q = fraza.trim();
        if (!q) { if (widok.typ === "szukaj") setWidok({ typ: "start" }); return; }
        const t = setTimeout(() => setWidok({ typ: "szukaj", fraza: q }), 350);
        return () => clearTimeout(t);
    }, [fraza]);

    useEffect(() => {
        let wazne = true;
        setIle(NA_RAZ);
        if (widok.typ === "ulubione") { setLista(ulubione); return; }
        if (widok.typ === "start") return;
        setLaduje(true);
        setLista([]);
        const zapytanie = widok.typ === "trendy" ? gifyZApi("/gifs/trending-gifs") : gifyZApi("/gifs/search", { q: widok.fraza });
        zapytanie.then(b => { if (wazne) setLista((Array.isArray(b) ? b : b?.gifs ?? []).map(naGif).filter(Boolean) as Gif[]); })
            .catch(e => logger.warn("GIF-y", e))
            .finally(() => wazne && setLaduje(false));
        return () => { wazne = false; };
    }, [widok]);

    const Kafel = ({ g }: { g: Gif; }) => (
        <button type="button" className={"vc-poke-gif" + (wybrane.some(x => x.url === g.url) ? " on" : "")} onClick={() => przelacz(g)}>
            <PodgladGifa src={g.src} />
        </button>
    );
    const Kategoria = ({ nazwa, src, ikona, onClick }: { nazwa: string; src?: string; ikona?: string; onClick: () => void; }) => (
        <button type="button" className="vc-poke-gif vc-poke-gifcat" onClick={onClick}>
            <PodgladGifa src={src} />
            <span>{ikona && <b>{ikona}</b>}{nazwa}</span>
        </button>
    );
    const tytul = widok.typ === "ulubione" ? "★ " + T("w_gifUlubione") : widok.typ === "trendy" ? "📈 " + T("w_gifTrendy") : widok.typ === "szukaj" ? widok.fraza : "";

    return (
        <div className="vc-poke-gifbox">
            <div className="vc-poke-gifbar">
                {widok.typ !== "start" && (
                    <button type="button" className="vc-poke-tool" aria-label={T("w_gifWstecz")} onClick={() => { setFraza(""); setWidok({ typ: "start" }); }}>←</button>
                )}
                {widok.typ !== "start" && widok.typ !== "szukaj"
                    ? <b className="vc-poke-giftitle">{tytul}</b>
                    : <input className="vc-poke-gifsearch" value={fraza} placeholder={T("w_gifSzukaj")} onChange={e => setFraza(e.currentTarget.value)} />}
            </div>
            <div className="vc-poke-gifs" onScroll={e => {
                const el = e.currentTarget;
                if (el.scrollTop + el.clientHeight > el.scrollHeight - 160) setIle(x => x + NA_RAZ);
            }}>
                {widok.typ === "start" ? (
                    <>
                        <Kategoria nazwa={T("w_gifUlubione")} ikona="★" src={ulubione[0]?.src} onClick={() => setWidok({ typ: "ulubione" })} />
                        <Kategoria nazwa={T("w_gifTrendy")} ikona="📈" src={pierwszyTrend} onClick={() => setWidok({ typ: "trendy" })} />
                        {kategorie.map(k => <Kategoria key={k.nazwa} nazwa={k.nazwa} src={k.src} onClick={() => { setFraza(k.nazwa); setWidok({ typ: "szukaj", fraza: k.nazwa }); }} />)}
                    </>
                ) : lista.length ? lista.slice(0, ile).map(g => <Kafel key={g.url} g={g} />)
                    : <div className="vc-poke-empty">{laduje ? "…" : widok.typ === "ulubione" ? T("w_brakGifow") : T("w_gifBrak")}</div>}
            </div>
        </div>
    );
}

function OknoWysylania({ modalProps, userId }: { modalProps: RenderModalProps; userId: string; }) {
    const [tekst, setTekst] = useState<string>(settings.store.domyslnaTresc);
    const [pliki, setPliki] = useState<{ plik: File; url: string; }[]>([]);
    const [gify, setGify] = useState<Gif[]>([]);
    const [panelGifow, setPanelGifow] = useState(false);
    const [wysylanie, setWysylanie] = useState(false);
    const [, odswiez] = useState(0);
    const pole = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        const i = setInterval(() => odswiez(x => x + 1), 1000);
        setTimeout(() => pole.current?.focus(), 50);
        return () => clearInterval(i);
    }, []);
    const [wszystkieUrl] = useState<string[]>([]); // do sprzątnięcia podglądów po zamknięciu okienka
    useEffect(() => () => wszystkieUrl.forEach(u => URL.revokeObjectURL(u)), []);

    const miejsca = MAKS_PLIKOW - pliki.length - gify.length;
    const dodaj = (lista: FileList | File[] | null | undefined) => {
        const nowe: { plik: File; url: string; }[] = [];
        for (const f of Array.from(lista ?? [])) {
            if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) continue;
            if (f.size > MAKS_PLIK) { showToast({ text: T("w_zaDuzy", { name: f.name }), variant: "critical" }); continue; }
            const url = URL.createObjectURL(f);
            wszystkieUrl.push(url);
            nowe.push({ plik: f, url });
        }
        if (nowe.length) setPliki(stare => [...stare, ...nowe].slice(0, Math.max(0, MAKS_PLIKOW - gify.length)));
    };
    const przelaczGif = (g: Gif) => setGify(stare => stare.some(x => x.url === g.url)
        ? stare.filter(x => x.url !== g.url)
        : stare.length + pliki.length >= MAKS_PLIKOW ? stare : [...stare, g]);

    // zaproszenie na mój kanał voice — jeśli tej osoby nie ma na serwerze, dostanie też zaproszenie na serwer
    const [kanalVoice] = useState(mojKanal);
    const [naSerwerze, setNaSerwerze] = useState(() => !!kanalVoice && jestNaSerwerze(userId, kanalVoice.serwerId));
    useEffect(() => {
        if (!kanalVoice || naSerwerze) return;
        fetchUserProfile(userId).then(() => setNaSerwerze(jestNaSerwerze(userId, kanalVoice.serwerId))).catch(() => { });
    }, []);
    const [zapros, setZapros] = useState<boolean>(settings.store.zapraszajNaKanal);

    const zostalo = pozostalo(userId);
    // okienko zamyka się od razu, zaczepka leci w tle (wynik pokazuje komunikat)
    const wyslij = () => {
        if (zostalo > 0 || wysylanie) return;
        setWysylanie(true);
        modalProps.onClose();
        void zaczep(userId, tekst, pliki.map(p => p.plik), { kanal: zapros && kanalVoice ? kanalVoice.id : null, gify: gify.map(g => g.url) });
    };
    const u: any = UserStore.getUser(userId);
    const { motyw: m } = settings.use(["motyw"]);

    return (
        <ModalRoot {...modalProps} size={ModalSize.SMALL} className={"vc-poke-root " + klasaOkna(m)}>
            <div className="vc-poke-shine" />
            <Naglowek obrazek={u ? awatar(u) : undefined} tytul={T("w_tytul", { name: nazwaUzytkownika(userId) })} podtytul={T("w_podtytul")} zamknij={modalProps.onClose} />
            <div
                className="vc-poke-body"
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); dodaj(e.dataTransfer?.files); }}
            >
                <div className="vc-poke-field">
                    <textarea
                        ref={pole}
                        className="vc-poke-input"
                        value={tekst}
                        rows={3}
                        maxLength={500}
                        placeholder={T("w_placeholder")}
                        onChange={e => setTekst(e.currentTarget.value)}
                        onPaste={e => { if (e.clipboardData?.files?.length) { e.preventDefault(); dodaj(e.clipboardData.files); } }}
                        onKeyDown={e => {
                            if (e.key === "Enter" && !e.shiftKey) {
                                e.preventDefault();
                                wyslij();
                            }
                        }}
                    />
                    <div className="vc-poke-tools">
                        <label className="vc-poke-tool" title={T("w_mediaPodpowiedz")}>
                            📎 {T("w_zalacz")}
                            <input type="file" accept="image/*,video/*" multiple hidden onChange={e => { dodaj(e.currentTarget.files); e.currentTarget.value = ""; }} />
                        </label>
                        <button type="button" className={"vc-poke-tool" + (panelGifow ? " on" : "")} onClick={() => setPanelGifow(x => !x)}>
                            GIF {T("w_gify")}
                        </button>
                        <span className="vc-poke-count">{tekst.length}/500</span>
                    </div>
                </div>
                {panelGifow && <PrzegladarkaGifow wybrane={gify} przelacz={przelaczGif} />}
                {(pliki.length > 0 || gify.length > 0) && (
                    <div className="vc-poke-thumbs">
                        {pliki.map((p, i) => (
                            <div key={p.url} className="vc-poke-thumb">
                                {p.plik.type.startsWith("video/") ? <video src={p.url} muted /> : <img src={p.url} alt="" />}
                                <button type="button" aria-label={T("w_usun")} onClick={() => setPliki(st => st.filter((_, k) => k !== i))}>✕</button>
                            </div>
                        ))}
                        {gify.map(g => (
                            <div key={g.url} className="vc-poke-thumb">
                                {g.wideo ? <video src={g.src} autoPlay loop muted playsInline /> : <img src={g.src} alt="" />}
                                <button type="button" aria-label={T("w_usun")} onClick={() => przelaczGif(g)}>✕</button>
                            </div>
                        ))}
                        {miejsca <= 0 && <span className="vc-poke-empty">max {MAKS_PLIKOW}</span>}
                    </div>
                )}
                {kanalVoice && (
                    <button type="button" className={"vc-poke-switch" + (zapros ? " on" : "")} onClick={() => setZapros(x => !x)}>
                        <span className="vc-poke-switch-ic">🔊</span>
                        <span className="vc-poke-switch-t">
                            <b>{T("w_zapros", { kanal: kanalVoice.nazwa })}</b>
                            <small>{naSerwerze ? kanalVoice.serwer : T("w_zaprosSerwer", { serwer: kanalVoice.serwer })}</small>
                        </span>
                        <span className="vc-poke-toggle"><i /></span>
                    </button>
                )}
                {tekst.trim() && (
                    <div className="vc-poke-preview">
                        <span className="vc-poke-label">{T("w_podglad")}</span>
                        <div className="vc-poke-bubble">{sformatuj(tekst.trim())}</div>
                    </div>
                )}
                {zostalo > 0 && <div className="vc-poke-notice">⏳ {T("w_odczekaj", { s: zostalo })}</div>}
            </div>
            <Przyciski lewo="Enter ↵" lista={[
                { text: T("w_anuluj"), onClick: modalProps.onClose },
                { text: wysylanie ? "…" : "👉 " + T("w_wyslij"), onClick: wyslij, glowny: true, wylaczony: zostalo > 0 || wysylanie },
            ]} />
        </ModalRoot>
    );
}

// ================================================================= menu kontekstowe
const menuUzytkownika: NavContextMenuPatchCallback = (children, { user }: { user?: { id: string; }; }) => {
    if (!user || user.id === UserStore.getCurrentUser()?.id) return;
    const { zablokowani } = settings.store;

    // „Zaczep…” (klik = okienko wysyłania, najechanie = blokowanie tej osoby) i „Szybka zaczepka”
    children.push(
        <Menu.MenuGroup>
            <Menu.MenuItem id="vc-zaczepki-zaczep" label={`👉 ${T("m_zaczep")}`} action={() => otworzWysylanie(user.id)}>
            <Menu.MenuCheckboxItem
                id="vc-zaczepki-blokuj"
                label={T("m_blokuj")}
                checked={lista(zablokowani).includes(user.id)}
                action={() => przelacz("zablokowani", user.id)}
            />
            </Menu.MenuItem>
            <Menu.MenuItem id="vc-zaczepki-szybka" label={`⚡ ${T("m_szybka")}`} action={() => zaczep(user.id, settings.store.domyslnaTresc)} />
        </Menu.MenuGroup>
    );
};

const menuSerwera: NavContextMenuPatchCallback = (children, { guild }: { guild?: { id: string; }; }) => {
    if (!guild) return;
    children.push(
        <Menu.MenuCheckboxItem
            id="vc-zaczepki-serwer"
            label={`👉 ${T("m_serwer")}`}
            checked={lista(settings.store.serwery).includes(guild.id)}
            action={() => przelacz("serwery", guild.id)}
        />
    );
};

// ================================================================= wtyczka
export default definePlugin({
    name: "Poke", // musi być wpisane wprost (build szuka tu nazwy dla native.ts)
    enabledByDefault: true, // kto wrzucił wtyczkę, chce jej używać — nie trzeba jej szukać na liście
    description: "TeamSpeak-style pokes: a popup, a shaking window and a “Hey, wake up!” voice in 7 languages and 3 voices. Right-click a person → Poke…, or /poke.",
    authors: [{ name: "Yasaiek", id: 0n }],
    settings,
    managedStyle,

    contextMenus: {
        "user-context": menuUzytkownika,
        "guild-context": menuSerwera,
    },

    commands: [{
        name: "poke",
        description: "Poke someone like on TeamSpeak",
        inputType: ApplicationCommandInputType.BUILT_IN,
        options: [
            { name: "user", description: "Who to poke", type: ApplicationCommandOptionType.USER, required: true },
            { name: "text", description: "Message (optional)", type: ApplicationCommandOptionType.STRING, required: false },
        ],
        execute: async args => {
            const kto = findOption<string>(args, "user");
            if (kto) await zaczep(kto, findOption(args, "text", settings.store.domyslnaTresc));
        },
    }],

    flux: {
        MESSAGE_CREATE({ message, optimistic }: { message: any; optimistic: boolean; }) {
            if (optimistic) return;
            zapamietajMoja(message);
            odbierz(message).catch(e => logger.error("Błąd przy odbieraniu zaczepki", e));
        },
        MESSAGE_REACTION_ADD(e: any) {
            potwierdzenie(e);
        },
        MESSAGE_UPDATE({ message }: { message: any; }) {
            if (message?.id) sluchaczeAktualizacji.get(message.id)?.(message);
        },
    },

    start() {
        przeniesStareUstawienia();
        DataStore.get<Record<string, number>>(KLUCZ_MA_POKE).then(z => { for (const [id, t] of Object.entries(z ?? {})) maPoke.set(id, t); }).catch(() => { });
        if (settings.store.autoAktualizacje) {
            czasAktualizacji = setTimeout(() => sprawdzAktualizacje(false), 20_000);
        }
    },

    stop() {
        clearTimeout(czasAktualizacji);
        audio?.pause();
        audio = null;
        document.documentElement.classList.remove("vc-zaczepki-trzes");
    },
});
