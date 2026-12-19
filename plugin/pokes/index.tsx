/*
 * Poke — zaczepki jak na TeamSpeaku, tylko na Discordzie.
 *
 * Wysyłanie: PPM na osobie → Zaczep… (albo /poke). Leci zwykła DM-ka z ukrytym znacznikiem,
 * więc kto nie ma wtyczki, zobaczy normalną wiadomość. Kto ma, dostanie okienko, głos „Hej, obudź się!”
 * w wybranym stylu i języku, trzęsienie okna i powiadomienie.
 *
 * Głosy: voices/*.ogg (tools/generate_voices.py) są wklejane do wtyczki przy buildzie.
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
import { fetchUserProfile, openPrivateChannel, sendMessage } from "@utils/discord";
import { Logger } from "@utils/Logger";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import type { CloudUpload as TCloudUpload, RenderModalProps } from "@vencord/discord-types";
import { CloudUploadPlatform } from "@vencord/discord-types/enums";
import { findByPropsLazy, findLazy } from "@webpack";
import {
    ChannelStore, closeModal, Constants, GuildMemberStore, GuildStore, Menu, Modal, openModal, Parser, PresenceStore,
    RelationshipStore, RestAPI, showToast, TextArea, UserProfileStore, UserStore, useEffect, useState, VoiceStateStore
} from "@webpack/common";

import { GLOSY } from "./voices";
import { Jezyk, JEZYKI, Klucz, NAZWY_JEZYKOW, rozwiaz, STYLE, Styl, tl } from "./i18n";
import managedStyle from "./style.css?managed";

const NAZWA = "Poke";
const STARA_NAZWA = "Zaczepki"; // nazwa wtyczki do 1.4.0 — stąd przenosimy zapisane ustawienia
const logger = new Logger(NAZWA, "#ff7a45");

// Wersja tej wtyczki — porównywana z plugin/manifest.json w repozytorium na GitHubie (autoaktualizacja).
export const WERSJA = "1.6.0";
const REPO_DOMYSLNE = "Yasaiek/Poke-for-Vencord";
const LINK_DOMYSLNY = "https://yasaiek.github.io/Poke-for-Vencord/z/{l}.html";
const CloudUpload: typeof TCloudUpload = findLazy(m => m.prototype?.trackUploadFinished);
const MAKS_PLIK = 10 * 1024 * 1024; // limit Discorda bez Nitro
const MAKS_PLIKOW = 4;
const Native = VencordNative.pluginHelpers.Poke as PluginNative<typeof import("./native")>;

// Niewidzialny znacznik na końcu wiadomości (+ stała końcówka „· Poke”, gdyby Discord go zjadł).
const ZNACZNIK = "\u2063\u2062\u2063";
const KONCOWKA = "· Poke";
const STARA_KONCOWKA = "· Zaczepki"; // zaczepki wysłane wersjami do 1.4.0

// ================================================================= języki
// Uwaga: tylko PlainSettings (bez proxy) — opisy ustawień są czytane w trakcie liczenia wartości domyślnych.
const plain = () => (PlainSettings.plugins as any)?.[NAZWA] ?? {};
const jezykUI = (): Jezyk => rozwiaz(plain().jezykInterfejsu);
const jezykPowiadomien = (): Jezyk => rozwiaz(plain().jezykPowiadomien);
const jezykGlosu = (): Jezyk => rozwiaz(plain().jezykGlosu);
const jezykWiadomosci = (): Jezyk => rozwiaz(plain().jezykWiadomosci);
const T = (k: Klucz, v?: Record<string, string | number>) => tl(jezykUI(), k, v);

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
    trzesienie: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_trzesienie", "d_trzesienie"),
    powiadomienie: opisane({ disabled: () => !settings.store.odbieranie, type: OptionType.BOOLEAN, default: true }, "s_powiadomienie", "d_powiadomienie"),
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
/** Link z banerem dla osób bez wtyczki: Discord sam robi z niego podgląd (baner, tytuł, opis).
 *  {l} = język wiadomości, {n} = twoja nazwa (przydaje się dla własnego Workera, który robi tytuł „X cię zaczepia!”). */
function linkZaproszenia(): string {
    if (!settings.store.linkZaproszenia) return "";
    const ja: any = UserStore.getCurrentUser();
    const wzor = settings.store.adresLinku.trim() || LINK_DOMYSLNY;
    const url = wzor.replaceAll("{l}", jezykWiadomosci()).replaceAll("{n}", encodeURIComponent(ja?.globalName || ja?.username || ""));
    return /^https:\/\/[^\s<>()]+$/.test(url) ? url : "";
}

function zbudujWiadomosc(tekst: string, kanal?: string): string {
    const j = jezykWiadomosci();
    const linie = [`👉 **${tl(j, "msg_tytul")}**`];
    const czysty = tekst.trim().slice(0, 500);
    if (czysty) linie.push(...czysty.split("\n").map(l => "> " + l));
    // zaproszenie na kanał voice: wzmianka kanału — klikalna też dla osób bez wtyczki
    if (kanal && /^\d{15,21}$/.test(kanal)) linie.push(`-# 🔊 <#${kanal}>`);
    const link = linkZaproszenia();
    const pobierz = link ? ` · [${tl(j, "msg_pobierz")}](${link})` : "";
    linie.push(`-# 🔔 ${tl(j, "msg_stopka")}${pobierz} ${KONCOWKA} ${ZNACZNIK}`);
    return linie.join("\n");
}

// ================================================================= media w zaczepce (bez IP loggerów)
// Pokazujemy WYŁĄCZNIE pliki z serwerów Discorda: załączniki (cdn/media.discordapp) i podglądy linków,
// które Discord sam pobrał i podaje przez swój proxy (images-ext-*.discordapp.net). Obcy adres nigdy nie
// jest ładowany automatycznie, więc nikt nie zobaczy twojego IP przez obrazek czy GIF w zaczepce.
const MEDIA_DISCORDA = /^https:\/\/(cdn\.discordapp\.com|media\.discordapp\.net|images-ext-\d+\.discordapp\.net)\//;
interface Medium { typ: "img" | "video"; url: string; }

function mediaZaczepki(m: any): Medium[] {
    const out: Medium[] = [];
    for (const a of m?.attachments ?? []) {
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

function odczytajWiadomosc(content: string | undefined): { tekst: string; kanal?: string; } | null {
    if (!content) return null;
    const linie = content.split("\n");
    const ostatnia = linie[linie.length - 1];
    if (!ostatnia.startsWith("-# 🔔") || !(ostatnia.includes(ZNACZNIK) || ostatnia.trimEnd().endsWith(KONCOWKA) || ostatnia.trimEnd().endsWith(STARA_KONCOWKA))) return null;
    const srodek = linie.slice(1, -1);
    const zaproszenie = srodek.find(l => l.startsWith("-# 🔊 <#"))?.match(/<#(\d{15,21})>/)?.[1];
    return {
        tekst: srodek.filter(l => !l.startsWith("-# 🔊 <#")).map(l => l.replace(/^> ?/, "")).join("\n").trim(),
        kanal: zaproszenie
    };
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
    return (
        <section>
            <Heading className={Margins.bottom8}>{T("s_wlasne")}</Heading>
            <Paragraph className={Margins.bottom8}>{T("d_wlasne")}</Paragraph>
            {[...STYLE, "chime" as const].map(styl => (
                <div key={styl} className="vc-zaczepki-wlasny">
                    <span className="vc-zaczepki-wlasny-nazwa">
                        <b>{T(`st_${styl}` as Klucz)}</b>
                        <small>{wlasneNazwy.get(styl) ?? T("o_wbudowany")}</small>
                    </span>
                    <Button size="small" variant="secondary" onClick={() => zagraj("", styl)}>▶</Button>
                    <label className="vc-zaczepki-zalacz">
                        {T("b_wybierz")}
                        <input type="file" accept="audio/*,.mp3,.ogg,.wav,.m4a,.opus,.webm" hidden onChange={e => { ustaw(styl, e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} />
                    </label>
                    {wlasneNazwy.has(styl) && <Button size="small" variant="dangerSecondary" onClick={() => usun(styl)}>{T("b_przywroc")}</Button>}
                </div>
            ))}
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

function naInnymKanaleVoice(id: string): boolean {
    const ja = UserStore.getCurrentUser()?.id;
    if (!ja) return false;
    const moj = VoiceStateStore.getVoiceStateForUser(ja);
    const jego = VoiceStateStore.getVoiceStateForUser(id);
    return !!(moj?.channelId && jego?.channelId && moj.guildId && moj.guildId === jego.guildId && moj.channelId !== jego.channelId);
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

    if (s.dzwiek && !(dnd && s.dnd === "cicho")) zagraj(zaczepka.tekst);
    if (s.trzesienie) trzes();
    if (s.okno) pokazOdebrana(autor, nazwa, zaczepka.tekst, message, zaczepka.kanal);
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

function pokazOdebrana(autor: any, nazwa: string, tekst: string, message: any, kanal?: string) {
    const klucz = "vc-zaczepka-" + autor.id;
    closeModal(klucz);
    openModal(props => <OknoOdebranej modalProps={props} autor={autor} nazwa={nazwa} tekst={tekst} message={message} kanal={kanal} />, { modalKey: klucz });
}

/** Tekst zaczepki z formatowaniem Discorda (pogrubienia, emoji, spoilery…). Linki są tylko do kliknięcia. */
const sformatuj = (tekst: string, message?: any) =>
    Parser.parse(tekst, true, { channelId: message?.channel_id, messageId: message?.id, allowLinks: true, allowEmojiLinks: true });

function Galeria({ media }: { media: Medium[]; }) {
    if (!media.length) return null;
    return (
        <div className={"vc-zaczepki-media vc-zaczepki-media-" + Math.min(media.length, 2)}>
            {media.map(m => m.typ === "video"
                ? <video key={m.url} src={m.url} autoPlay loop muted playsInline />
                : <img key={m.url} src={m.url} alt="" loading="lazy" />)}
        </div>
    );
}

// wejście na kanał voice tak, jakby się go kliknęło (ta sama funkcja, której używa Discord)
const AkcjeVoice = findByPropsLazy("selectVoiceChannel");

function OknoOdebranej({ modalProps, autor, nazwa, tekst, message, kanal }: { modalProps: RenderModalProps; autor: any; nazwa: string; tekst: string; message: any; kanal?: string; }) {
    const j = jezykPowiadomien();
    // zaproszenie pokazujemy tylko na kanał, który widzisz (jesteś na tym serwerze i masz dostęp)
    const kanalVoice: any = kanal ? ChannelStore.getChannel(kanal) : null;
    const zaproszenie = kanalVoice && kanalVoice.guild_id ? { id: kanalVoice.id, nazwa: "#" + kanalVoice.name, serwer: GuildStore.getGuild(kanalVoice.guild_id)?.name ?? "" } : null;
    const dolacz = () => {
        modalProps.onClose();
        try { AkcjeVoice.selectVoiceChannel(zaproszenie!.id); } catch (e) { logger.error("Nie udało się wejść na kanał", e); }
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
    return (
        <Modal
            {...modalProps}
            size={media.length ? "md" : "sm"}
            title={tl(j, "n_tytul", { name: nazwa })}
            subtitle={new Date().toLocaleTimeString(j, { hour: "2-digit", minute: "2-digit" })}
            actions={zaproszenie ? [
                { text: tl(j, "n_otworz"), variant: "secondary", onClick: () => { modalProps.onClose(); openPrivateChannel(autor.id); } },
                { text: tl(j, "n_nieTeraz"), variant: "secondary", onClick: modalProps.onClose },
                { text: "🔊 " + tl(j, "n_dolacz"), variant: "primary", onClick: dolacz },
            ] : [
                { text: tl(j, "n_otworz"), variant: "secondary", onClick: () => { modalProps.onClose(); openPrivateChannel(autor.id); } },
                { text: tl(j, "n_oddaj"), variant: "secondary", onClick: () => { modalProps.onClose(); otworzWysylanie(autor.id); } },
                { text: tl(j, "n_ok"), variant: "primary", onClick: modalProps.onClose },
            ]}
        >
            <div className="vc-zaczepki-odebrana">
                <img className="vc-zaczepki-awatar" src={awatar(autor)} alt="" />
                <div className="vc-zaczepki-dymek">
                    {tekst ? sformatuj(tekst, message) : !media.length && <span className="vc-zaczepki-pusto">{tl(j, "n_bezTresci")}</span>}
                    <Galeria media={media} />
                    {zaproszenie && (
                        <div className="vc-zaczepki-zaproszenie">
                            🔊 {tl(j, "n_zaprasza", { name: nazwa, kanal: zaproszenie.nazwa })}
                            {zaproszenie.serwer && <small> · {zaproszenie.serwer}</small>}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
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

/** Mój kanał voice — tylko jeśli osoba, którą zaczepiam, jest na tym samym serwerze (inaczej i tak by nie weszła). */
function mojKanalDla(userId: string): { id: string; nazwa: string; } | null {
    const ja = UserStore.getCurrentUser()?.id;
    const v = ja ? VoiceStateStore.getVoiceStateForUser(ja) : undefined;
    if (!v?.channelId || !v.guildId) return null;
    const naSerwerze = GuildMemberStore.isMember(v.guildId, userId)
        || !!UserProfileStore.getMutualGuilds(userId)?.some(m => m.guild.id === v.guildId);
    if (!naSerwerze) return null;
    const kanal: any = ChannelStore.getChannel(v.channelId);
    return { id: v.channelId, nazwa: "#" + (kanal?.name ?? v.channelId) };
}

async function czekajNaKanal(id: string): Promise<boolean> {
    for (let i = 0; i < 40 && !ChannelStore.getChannel(id); i++) await new Promise(r => setTimeout(r, 100));
    return !!ChannelStore.getChannel(id);
}

async function zaczep(userId: string, tekst: string, pliki: File[] = [], kanalVoice?: string | null): Promise<boolean> {
    // szybka zaczepka (kanalVoice === undefined): zaproszenie według ustawienia
    if (kanalVoice === undefined) kanalVoice = settings.store.zapraszajNaKanal ? mojKanalDla(userId)?.id : null;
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
        const kanal = await idDm(userId);
        const content = zbudujWiadomosc(tekst, kanalVoice ?? undefined);
        if (await czekajNaKanal(kanal)) {
            // obrazki/GIF-y lecą jako zwykłe załączniki Discorda (te same, co przy wklejaniu na czat)
            const opcje: any = pliki.length
                ? { attachmentsToUpload: pliki.map(f => new CloudUpload({ file: f, platform: CloudUploadPlatform.WEB } as any, kanal)) }
                : {};
            await sendMessage(kanal, { content }, true, opcje);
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

function OknoWysylania({ modalProps, userId }: { modalProps: RenderModalProps; userId: string; }) {
    const [tekst, setTekst] = useState<string>(settings.store.domyslnaTresc);
    const [pliki, setPliki] = useState<{ plik: File; url: string; }[]>([]);
    const [wysylanie, setWysylanie] = useState(false);
    const [, odswiez] = useState(0);

    useEffect(() => {
        const i = setInterval(() => odswiez(x => x + 1), 1000);
        return () => clearInterval(i);
    }, []);
    const [wszystkieUrl] = useState<string[]>([]); // do sprzątnięcia podglądów po zamknięciu okienka
    useEffect(() => () => wszystkieUrl.forEach(u => URL.revokeObjectURL(u)), []);

    const dodaj = (lista: FileList | File[] | null | undefined) => {
        const nowe: { plik: File; url: string; }[] = [];
        for (const f of Array.from(lista ?? [])) {
            if (!f.type.startsWith("image/") && !f.type.startsWith("video/")) continue;
            if (f.size > MAKS_PLIK) { showToast({ text: T("w_zaDuzy", { name: f.name }), variant: "critical" }); continue; }
            const url = URL.createObjectURL(f);
            wszystkieUrl.push(url);
            nowe.push({ plik: f, url });
        }
        if (nowe.length) setPliki(stare => [...stare, ...nowe].slice(0, MAKS_PLIKOW));
    };
    const usun = (i: number) => setPliki(stare => stare.filter((_, k) => k !== i));

    const kanalVoice = mojKanalDla(userId);
    const [zapros, setZapros] = useState<boolean>(settings.store.zapraszajNaKanal);
    const zostalo = pozostalo(userId);
    const wyslij = async () => {
        if (zostalo > 0 || wysylanie) return;
        setWysylanie(true);
        const ok = await zaczep(userId, tekst, pliki.map(p => p.plik), zapros && kanalVoice ? kanalVoice.id : null);
        setWysylanie(false);
        if (ok) modalProps.onClose();
    };

    return (
        <Modal
            {...modalProps}
            size="sm"
            title={T("w_tytul", { name: nazwaUzytkownika(userId) })}
            subtitle={T("w_podtytul")}
            notice={zostalo > 0 ? { message: T("w_odczekaj", { s: zostalo }), type: "warning" } : undefined}
            actions={[
                { text: T("w_anuluj"), variant: "secondary", onClick: modalProps.onClose },
                { text: T("w_wyslij"), variant: "primary", onClick: wyslij, loading: wysylanie, disabled: zostalo > 0 },
            ]}
        >
            <div
                className="vc-zaczepki-wysylanie"
                onDragOver={e => e.preventDefault()}
                onDrop={e => { e.preventDefault(); dodaj(e.dataTransfer?.files); }}
            >
                <Heading className={Margins.bottom8}>{T("w_tresc")}</Heading>
                <TextArea
                    value={tekst}
                    onChange={setTekst}
                    placeholder={T("w_placeholder")}
                    maxLength={500}
                    autosize
                    autoFocus
                    onPaste={e => { if (e.clipboardData?.files?.length) { e.preventDefault(); dodaj(e.clipboardData.files); } }}
                    onKeyDown={e => {
                        if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            wyslij();
                        }
                    }}
                />
                <div className="vc-zaczepki-pasek">
                    <label className="vc-zaczepki-zalacz">
                        📎 {T("w_zalacz")}
                        <input type="file" accept="image/*,video/*" multiple hidden onChange={e => { dodaj(e.currentTarget.files); e.currentTarget.value = ""; }} />
                    </label>
                    <span>Enter = {T("w_wyslij")} · Shift+Enter = ↵</span>
                </div>
                <Paragraph className={Margins.top8} size="sm">{T("w_mediaPodpowiedz")}</Paragraph>
                {kanalVoice && (
                    <label className="vc-zaczepki-zapros">
                        <input type="checkbox" checked={zapros} onChange={e => setZapros(e.currentTarget.checked)} />
                        🔊 {T("w_zapros", { kanal: kanalVoice.nazwa })}
                    </label>
                )}
                {pliki.length > 0 && (
                    <div className="vc-zaczepki-miniatury">
                        {pliki.map((p, i) => (
                            <div key={p.url} className="vc-zaczepki-miniatura">
                                {p.plik.type.startsWith("video/") ? <video src={p.url} muted /> : <img src={p.url} alt="" />}
                                <button type="button" aria-label={T("w_usun")} onClick={() => usun(i)}>✕</button>
                            </div>
                        ))}
                    </div>
                )}
                {tekst.trim() && (
                    <>
                        <Heading className={Margins.top16 + " " + Margins.bottom8}>{T("w_podglad")}</Heading>
                        <div className="vc-zaczepki-dymek vc-zaczepki-podglad">{sformatuj(tekst.trim())}</div>
                    </>
                )}
            </div>
        </Modal>
    );
}

// ================================================================= menu kontekstowe
const menuUzytkownika: NavContextMenuPatchCallback = (children, { user }: { user?: { id: string; }; }) => {
    if (!user || user.id === UserStore.getCurrentUser()?.id) return;
    const { dozwoleni, zablokowani } = settings.store;

    // „Zaczep…” (klik = okienko wysyłania, najechanie = blokowanie / zawsze pozwalaj dla tej osoby) i „Szybka zaczepka”
    children.push(
        <Menu.MenuGroup>
            <Menu.MenuItem id="vc-zaczepki-zaczep" label={`👉 ${T("m_zaczep")}`} action={() => otworzWysylanie(user.id)}>
            <Menu.MenuCheckboxItem
                id="vc-zaczepki-blokuj"
                label={T("m_blokuj")}
                checked={lista(zablokowani).includes(user.id)}
                action={() => przelacz("zablokowani", user.id)}
            />
            <Menu.MenuCheckboxItem
                id="vc-zaczepki-zawsze"
                label={T("m_zawsze")}
                checked={lista(dozwoleni).includes(user.id)}
                action={() => przelacz("dozwoleni", user.id)}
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
    authors: [{ name: "Sówka", id: 0n }],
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
            odbierz(message).catch(e => logger.error("Błąd przy odbieraniu zaczepki", e));
        },
        MESSAGE_UPDATE({ message }: { message: any; }) {
            if (message?.id) sluchaczeAktualizacji.get(message.id)?.(message);
        },
    },

    start() {
        przeniesStareUstawienia();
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
