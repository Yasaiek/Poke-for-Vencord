// Poke for Sunbird (Discord Phoenix). The Vencord plugin is ../../pokes/index.tsx; this is the same thing for
// Discord's new app. Both send the same message with the same invisible signature, so Vencord and Phoenix poke
// each other. Built into ../poke.js by tools/build_sunbird.py – change it here, not there.
//
// What a Phoenix plugin cannot do, so it differs from Vencord: no HTML (the popup is Sunbird's panel, without our
// 7 looks, and pictures from a poke are in the chat), no file uploads (no pictures of your own, no banner for people
// without Poke) and no sound – that one is done by a small library, ../voice (Sunbird asks the user first).
import { JEZYKI, Jezyk, Klucz, NAZWY_JEZYKOW, STYLE, tl } from "../../pokes/i18n";
import { EXTRA, Extra } from "./texts";

declare const phoenix: any;
declare const VERSION: string, VOICE_URL: string, VOICE_SHA256: string;

const LINK = "https://yasaiek.github.io/Poke-for-Vencord/z/{l}.html";
const EYES = "👀";
const log = phoenix.log, store = phoenix.storage, ui = phoenix.ui;
const err = (e: any) => String((e && e.message) || e);
const sleep = (ms: number): Promise<void> => phoenix.sleep(ms);
let alive = true;

// ================================================================= languages
let discordLang: Jezyk = isLang(store.get("lang")) ? store.get("lang") : "en";
function isLang(l: unknown): l is Jezyk { return (JEZYKI as readonly unknown[]).includes(l); }
const lang = (picked: unknown): Jezyk => isLang(picked) ? picked : discordLang;
const T = (k: Klucz, v?: Record<string, string | number>) => tl(lang(S && S.jezykInterfejsu), k, v);
const N = (k: Klucz, v?: Record<string, string | number>) => tl(lang(S.jezykPowiadomien), k, v);
const X = (k: Extra, name = "", l?: Jezyk) => EXTRA[l ?? lang(S && S.jezykInterfejsu)][k].replace("{name}", name);

// ================================================================= settings (same names as in the Vencord plugin)
let S: any;
function define() {
    const languages = [{ label: T("o_auto"), value: "auto" }, ...JEZYKI.map(j => ({ label: NAZWY_JEZYKOW[j], value: j as string }))];
    const on = (title: string, description: string, def = true, onChange?: (v: boolean) => void) => ({ type: "switch", title, description, default: def, ...(onChange ? { onChange } : {}) });
    const pick = (title: string, description: string, options: { label: string; value: string; }[], def: string, onChange?: (v: string) => void) => ({ type: "select", title, description, options, default: def, ...(onChange ? { onChange } : {}) });
    const slide = (title: string, description: string, def: number, max: number, step: number) => ({ type: "slider", title, description, default: def, min: 0, max, step });
    const text = (title: string, description: string, onChange?: () => void) => ({ type: "text", title, description, default: "", ...(onChange ? { onChange } : {}) });
    S = phoenix.settings.define({
        odbieranie: on(T("s_odbieranie"), T("d_odbieranie")),
        odZnajomych: on(T("s_odZnajomych"), T("d_odZnajomych")),
        odSerwerow: on(T("s_odSerwerow"), T("d_odSerwerow"), false, v => { if (v) S.odNieznajomych = false; }),
        odNieznajomych: on(T("s_odNieznajomych"), T("d_odNieznajomych"), false, v => { if (v) S.odSerwerow = false; }),
        tylkoInnyKanalVoice: on(T("s_tylkoVoice"), T("d_tylkoVoice"), false),
        // what was ticked in a menu (kept apart, a plugin cannot write a text setting) gives way to a list typed anew
        serwery: text(T("s_serwery"), T("d_serwery"), () => store.set("servers", {})),
        dozwoleni: text(T("s_dozwoleni"), T("d_dozwoleni")),
        zablokowani: text(T("s_zablokowani"), X("blockedD"), () => store.set("blocked", {})),
        odstepOdbierania: slide(T("s_odstepOdbierania"), T("d_odstepOdbierania"), 10, 300, 5),
        odstepWysylania: slide(T("s_odstepWysylania"), T("d_odstepWysylania"), 15, 300, 5),
        okno: on(T("s_okno"), T("d_okno")),
        trzesienie: on(T("s_trzesienie"), X("shake")),
        potwierdzaj: on(T("s_potwierdzaj"), T("d_potwierdzaj")),
        dnd: pick(T("s_dnd"), T("d_dnd"), [
            { label: T("o_dndNormalnie"), value: "normalnie" }, { label: T("o_dndCicho"), value: "cicho" }, { label: T("o_dndIgnoruj"), value: "ignoruj" },
        ], "cicho"),
        dzwiek: on(T("s_dzwiek"), T("d_dzwiek"), true, v => { if (!v) stopVoice(); }),
        zgoda: { type: "notice", title: X("voiceT"), description: X("voice") },
        styl: pick(T("s_styl"), T("d_styl"), [
            ...STYLE.map(s => ({ label: T(`st_${s}` as Klucz), value: s as string })), { label: T("st_chime"), value: "chime" }, { label: T("st_random"), value: "random" },
        ], "woman"),
        jezykGlosu: pick(T("s_jezykGlosu"), T("d_jezykGlosu"), languages, "auto"),
        glosnosc: slide(T("s_glosnosc"), T("d_glosnosc"), 70, 100, 5),
        dzwonekPrzed: on(T("s_dzwonekPrzed"), T("d_dzwonekPrzed"), false),
        podglad: { type: "button", title: T("b_podglad"), description: T("s_podglad"), onPress: () => { if (!voice()) ui.toast(X("voiceNo")); } },
        przyklad: { type: "button", title: T("b_pokazPrzyklad"), onPress: () => { void sample(); } },
        jezykInterfejsu: pick(T("s_jezykInterfejsu"), X("langD"), languages, "auto", () => { sleep(50).then(() => { if (alive) { define(); menus(); } }); }),
        jezykPowiadomien: pick(T("s_jezykPowiadomien"), T("d_jezykPowiadomien"), languages, "auto"),
        jezykWiadomosci: pick(T("s_jezykWiadomosci"), T("d_jezykWiadomosci"), languages, "auto"),
        domyslnaTresc: text(T("s_domyslnaTresc"), T("d_domyslnaTresc")),
        zapraszajNaKanal: on(T("s_zaproszenie"), T("d_zaproszenie")),
        linkZaproszenia: on(X("linkT"), X("linkD")),
    });
}

const ids = (s: unknown) => String(s ?? "").split(/[\s,;]+/).filter(x => /^\d{15,21}$/.test(x));
type Ticks = Record<string, boolean>;
const ticks = (key: "servers" | "blocked"): Ticks => store.get(key) ?? {};
const has = (key: "servers" | "blocked", id: string) => ticks(key)[id] ?? ids(key === "servers" ? S.serwery : S.zablokowani).includes(id);
function tick(key: "servers" | "blocked", id: string): boolean {
    const now = !has(key, id);
    store.set(key, { ...ticks(key), [id]: now });
    return now;
}
/** Servers picked in the settings or in a server's menu. */
const servers = () => [...new Set([...ids(S.serwery), ...Object.keys(ticks("servers"))])].filter(id => has("servers", id));

// ================================================================= what Discord knows
interface User { id: string; username?: string; global_name?: string | null; avatar?: string | null; bot?: boolean; }
let me: User | null = null;
const myId = (): string => (phoenix.here && phoenix.here()?.userId) || (me && me.id) || "";

async function loadMe() {
    for (let i = 0; alive && i < 60; i++) {
        try { me = await phoenix.discord.me(); } catch { /* not signed in yet */ }
        if (me) break;
        await sleep(2000);
    }
    const l = String((me as any)?.locale ?? "").slice(0, 2).toLowerCase();
    if (isLang(l) && l !== discordLang) {
        discordLang = l;
        store.set("lang", l);
        define();
        menus();
    }
}

const key20 = (id: string) => id.padStart(20, "0");
/** Rows of Discord's own local cache; none when it cannot be read. */
async function rows(query: string, ...args: string[]): Promise<any[]> {
    try { return await phoenix.stores.sql(query, ...args) ?? []; } catch (e) { log.warn("cache:", err(e)); return []; }
}
const json = (r: any) => { try { return JSON.parse(r.v); } catch { return null; } };

async function api(method: "GET" | "POST" | "PUT", path: string, body?: object): Promise<any> {
    const d = phoenix.discord;
    const r = method === "GET" ? await d.get(path) : method === "PUT" ? await d.put(path) : await d.post(path, body);
    if (!r.ok) throw Object.assign(new Error(`${method} ${path.split("?")[0].replace(/\d{15,}/g, "…")}: ${r.status}`), { status: r.status });
    try { return r.json(); } catch { return null; }
}

const names = new Map<string, User>();
async function user(id: string): Promise<User> {
    const known = names.get(id) ?? json((await rows("SELECT CAST(v AS TEXT) AS v FROM users WHERE k = ?", key20(id)))[0] ?? {})
        ?? await api("GET", `/users/${id}`).catch(() => null) ?? { id, username: id };
    names.set(id, known);
    return known;
}
const nameOf = (u: User) => u.global_name || u.username || u.id;
const avatar = (u: User) => u.avatar
    ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128`
    : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;

/** 1 friend, 2 blocked, 0 neither. */
async function relation(id: string): Promise<number> {
    const r = await rows("SELECT CAST(v AS TEXT) AS v FROM relationships WHERE k = ?", key20(id));
    return Number(json(r[0] ?? {})?.type ?? 0);
}

interface Room { id: string; name: string; guild: string; guildName: string; type: number; }
async function channel(id: string): Promise<Room | null> {
    const r = (await rows("SELECT k, CAST(v AS TEXT) AS v FROM channels WHERE substr(k, 22) = ?", key20(id)))[0];
    const c = r && json(r);
    if (!c) return null;
    const guild = String(r.k).slice(0, 20).replace(/^0+/, "");
    const g = guild ? (await rows("SELECT json_extract(CAST(v AS TEXT), '$.properties.name') AS name FROM guilds WHERE k = ?", key20(guild)))[0] : null;
    return { id, name: "#" + (c.name ?? id), guild, guildName: g?.name ?? "", type: Number(c.type) };
}

/** Servers this person and I share, as Discord's profile says. */
async function mutual(id: string): Promise<string[]> {
    try { return ((await api("GET", `/users/${id}/profile?with_mutual_guilds=true&with_mutual_friends=false`))?.mutual_guilds ?? []).map((g: any) => String(g.id)); } catch { return []; }
}
const inCache = async (id: string, guilds: string[]) => {
    const found = (await rows("SELECT DISTINCT substr(k, 1, 20) AS g FROM members WHERE substr(k, 22) = ?", key20(id))).map(r => String(r.g).replace(/^0+/, ""));
    return found.some(g => !guilds.length || guilds.includes(g));
};
/** Is this person on one of these servers (none given = on any of mine)? */
const onServer = async (id: string, guilds: string[]) =>
    await inCache(id, guilds) || (await mutual(id)).some(g => !guilds.length || guilds.includes(g));

/** The status from the account's settings, a protobuf: field 11, in it 1, in it 1. */
async function status(): Promise<string> {
    const hex = String((await rows("SELECT hex(v) AS v FROM user_settings_proto WHERE k = 'settings.preloaded'"))[0]?.v ?? "");
    let b = Uint8Array.from(hex.match(/../g) ?? [], x => parseInt(x, 16));
    for (const want of [11, 1, 1]) {
        let i = 0, found: Uint8Array | null = null;
        const int = () => { let n = 0, m = 1; for (; i < b.length;) { const c = b[i++]; n += (c & 127) * m; if (c < 128) break; m *= 128; } return n; };
        while (i < b.length && !found) {
            const tag = int(), wire = tag % 8;
            if (wire === 2) { const n = int(); if (Math.floor(tag / 8) === want) found = b.slice(i, i + n); i += n; }
            else if (wire === 0) int();
            else if (wire === 1) i += 8;
            else if (wire === 5) i += 4;
            else return "";
        }
        if (!found) return "";
        b = found;
    }
    return String.fromCharCode(...b);
}

// ---------- who is in which voice channel, from Discord's events (as Sunbird's voice-indicator does it)
const calls = new Map<string, { channel: string; guild: string; }>();
function readVoice(x: any, guild = "") {
    if (Array.isArray(x)) return x.forEach(y => readVoice(y, guild));
    if (!x || typeof x !== "object") return;
    const g = String(x.guild_id ?? (x.user_id ? guild : x.id ?? guild));
    if (x.user_id) {
        if (x.channel_id) calls.set(String(x.user_id), { channel: String(x.channel_id), guild: x.guild_id === null ? "" : g });
        else calls.delete(String(x.user_id));
    }
    if (x.voice_states) readVoice(x.voice_states, g);
    if (x.guilds) readVoice(x.guilds);
}

// ================================================================= the message (the same as the Vencord plugin's)
const MARK = "\u2063\u2062\u2063";
const DIGITS = ["\u200b", "\u200c", "\u200d", "\u2060"];
const SALT = "Poke-for-Vencord|zaczepka|1";
const SIGNATURE = /[\u200b\u200c\u200d\u2060]{48}$/;
const norm = (t: string) => t.replace(/[\s\u200b-\u200f\u2060-\u2064\ufeff]/g, "");

function utf8(s: string): number[] {
    const out: number[] = [];
    for (const ch of s) {
        let c = ch.codePointAt(0)!;
        if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd; // half of a pair, as TextEncoder does it
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
        else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
        else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
}

/** SHA-256 (FIPS 180-4) – a Phoenix plugin has no crypto.subtle. */
const root = (n: number, p: number) => { const r = n ** (1 / p); return ((r - Math.floor(r)) * 0x100000000) | 0; };
const PRIMES = (() => { const p: number[] = []; for (let n = 2; p.length < 64; n++) if (p.every(q => n % q)) p.push(n); return p; })();
const K = PRIMES.map(p => root(p, 3)), H0 = PRIMES.slice(0, 8).map(p => root(p, 2));
function sha256(bytes: number[]): number[] {
    const m = [...bytes, 0x80];
    while (m.length % 64 !== 56) m.push(0);
    const bits = bytes.length * 8;
    for (let i = 7; i >= 0; i--) m.push(Math.floor(bits / 256 ** i) & 255);
    const h = [...H0], w = new Array<number>(64), rot = (x: number, n: number) => x >>> n | x << 32 - n;
    for (let o = 0; o < m.length; o += 64) {
        for (let i = 0; i < 64; i++) {
            if (i < 16) { w[i] = m[o + i * 4] << 24 | m[o + i * 4 + 1] << 16 | m[o + i * 4 + 2] << 8 | m[o + i * 4 + 3]; continue; }
            const a = w[i - 15], b = w[i - 2];
            w[i] = w[i - 16] + (rot(a, 7) ^ rot(a, 18) ^ a >>> 3) + w[i - 7] + (rot(b, 17) ^ rot(b, 19) ^ b >>> 10) | 0;
        }
        let [a, b, c, d, e, f, g, z] = h;
        for (let i = 0; i < 64; i++) {
            const t1 = z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0;
            const t2 = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
            z = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
        }
        [a, b, c, d, e, f, g, z].forEach((x, i) => { h[i] = h[i] + x | 0; });
    }
    return h.flatMap(x => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255]);
}

function digest(author: string, to: string, minute: number, content: string): string {
    const h = sha256(utf8(`${SALT}|${author}|${to}|${minute}|${norm(content)}`));
    let out = "";
    for (let i = 0; i < 8; i++) for (let k = 6; k >= 0; k -= 2) out += DIGITS[h[i] >> k & 3];
    return out;
}
function sign(content: string, author: string, to: string): string {
    const minute = Math.floor(Date.now() / 60000);
    let time = "";
    for (let i = 15; i >= 0; i--) time += DIGITS[Math.floor(minute / 4 ** i) % 4];
    return time + digest(author, to, minute, content);
}
function signed(content: string, author: string, to: string, when: number): boolean {
    const p = content.match(SIGNATURE)?.[0];
    if (!p) return false;
    const minute = [...p.slice(0, 16)].reduce((n, c) => n * 4 + DIGITS.indexOf(c), 0);
    if (Math.abs(minute - when / 60000) > 15) return false;
    return p.slice(16) === digest(author, to, minute, content.slice(0, -48));
}

interface Poke { text: string; channel?: string; code?: string; }
function read(content: unknown): Poke | null {
    if (typeof content !== "string") return null;
    const lines = content.split("\n"), last = lines[lines.length - 1];
    if (!lines[0].startsWith("👉") || !last.startsWith("-# 🔔") || !last.includes(MARK)) return null;
    const middle = lines.slice(1, -1), room = middle.find(l => l.startsWith("-# 🔊 <#")) ?? "";
    return {
        text: middle.filter(l => l.startsWith(">")).map(l => l.replace(/^> ?/, "")).join("\n").trim(),
        channel: room.match(/<#(\d{15,21})>/)?.[1],
        code: room.match(/discord\.gg\/([\w-]{2,32})/)?.[1],
    };
}

const GIF = /https:\/\/(?:(?:www\.|media\.)?tenor\.com|(?:www\.|media\d*\.)?giphy\.com|i\.giphy\.com)\/[^\s<>]+/g;
function write(typed: string, to: string, invite: { channel: string; code?: string; } | null): string {
    const l = lang(S.jezykWiadomosci), lines = [`👉 **${tl(l, "msg_tytul")}**`];
    // a GIF's link goes on a line of its own, that is how Discord plays it (and how the other side finds it)
    const gifs = (typed.match(GIF) ?? []).slice(0, 4);
    const clean = typed.replace(GIF, "").trim().slice(0, 500);
    if (clean) lines.push(...clean.split("\n").map(x => "> " + x));
    lines.push(...gifs);
    if (invite) lines.push(`-# 🔊 <#${invite.channel}>` + (invite.code && /^[\w-]{2,32}$/.test(invite.code) ? ` · https://discord.gg/${invite.code}` : ""));
    if (S.linkZaproszenia && !hasPoke(to)) lines.push(`-# 📥 ${tl(l, "msg_brak")} [${tl(l, "msg_tutaj")}](<${LINK.replace("{l}", l)}>)`);
    lines.push(`-# 🔔 ${tl(l, "msg_stopka")} · Poke ${MARK}`);
    const content = lines.join("\n");
    return content + sign(content, myId(), to);
}

// ---------- who has Poke: they sent a signed poke or answered ours with 👀
const known: Record<string, number> = store.get("hasPoke") ?? {};
const hasPoke = (id: string) => id in known;
function markPoke(id: string) {
    if (hasPoke(id)) return;
    known[id] = Date.now();
    store.set("hasPoke", known);
}

// ================================================================= the voice
let library: Promise<number | null> | null = null, loaded: number | null = null;
function loadVoice() {
    if (library || !phoenix.native || phoenix.platform !== "windows") return;
    library = phoenix.native.load(VOICE_URL, VOICE_SHA256).then((id: number) => (loaded = id), (e: any) => { log.warn("voice:", err(e)); library = null; return null; });
}
function native(name: string, arg = ""): boolean {
    if (loaded === null) return false;
    try { return phoenix.native.call(loaded, name, arg) === "ok"; } catch (e) { log.warn(name + ":", err(e)); return false; }
}
function voice(): boolean {
    let style = S.styl;
    if (style === "random") style = STYLE[Math.floor(Math.random() * STYLE.length)];
    const clip = style === "chime" ? "chime" : style === "anime" ? "ja_anime" : `${lang(S.jezykGlosu)}_${style}`;
    return native("poke_play", `${clip},${Math.round(S.glosnosc)},${S.dzwonekPrzed ? 1 : 0}`);
}
const stopVoice = () => { native("poke_stop"); };

/** A place in Discord. With the library the link goes to this very app; otherwise Windows picks who opens it. */
function go(path: string) {
    if (native("poke_open", "discord://-/" + path)) return;
    try { ui.openUrl("discord://-/" + path); } catch (e) { log.warn("open:", err(e)); }
}

// ================================================================= receiving
const lastFrom = new Map<string, number>(), lastTo = new Map<string, number>(), seen = new Set<string>();

async function allowed(id: string): Promise<boolean> {
    const rel = await relation(id);
    if (has("blocked", id) || rel === 2) return false;
    if (ids(S.dozwoleni).includes(id)) return true;
    if (S.tylkoInnyKanalVoice) {
        const mine = calls.get(myId()), theirs = calls.get(id);
        if (!mine?.guild || !theirs || mine.guild !== theirs.guild || mine.channel === theirs.channel) return false;
    }
    if (rel === 1) { if (S.odZnajomych) return true; } else if (S.odNieznajomych) return true;
    return !!S.odSerwerow && onServer(id, servers());
}

async function receive(m: any) {
    if (!S.odbieranie || !m || m.guild_id) return;
    const poke = read(m.content), from: User = m.author, my = myId();
    if (!poke || !from || !my || from.id === my || from.bot || seen.has(m.id)) return;
    seen.add(m.id);
    if (seen.size > 200) seen.delete(seen.values().next().value!);
    if (!signed(m.content, from.id, my, Date.parse(m.timestamp) || Date.now())) return log.info("a message that looks like a poke has no valid signature, left alone");
    markPoke(from.id);
    names.set(from.id, from);
    // one-on-one chats only
    if ((m.channel_type ?? (await channel(m.channel_id))?.type ?? 1) !== 1) return;
    if (Date.now() - (lastFrom.get(from.id) ?? 0) < S.odstepOdbierania * 1000 || !await allowed(from.id)) return;
    lastFrom.set(from.id, Date.now());
    const dnd = S.dnd !== "normalnie" && await status() === "dnd";
    if (dnd && S.dnd === "ignoruj") return;
    if (S.potwierdzaj) api("PUT", `/channels/${m.channel_id}/messages/${m.id}/reactions/${encodeURIComponent(EYES)}/@me`).catch(e => log.warn("confirm:", err(e)));
    if (S.dzwiek && !dnd) voice();
    await show(from, poke, m);
}

/** 👀 from the person I poked: it arrived and they have Poke. */
const mine = new Map<string, string>();
function reaction(message: any, who: any, emoji: any) {
    if (emoji?.name !== EYES || !who || mine.get(String(message)) !== String(who)) return;
    mine.delete(String(message));
    markPoke(String(who));
    user(String(who)).then(u => ui.toast(T("w_odebral", { name: nameOf(u) })));
}

const media = (m: any) => (m.attachments ?? []).some((a: any) => !/^poke-card\.(png|jpg)$/.test(a.filename ?? "")) || (m.content ?? "").split("\n").some((l: string) => /^https:\/\/\S+$/.test(l));

// ---------- windows
interface Panel { close(): boolean; move(x: number, y: number): boolean; update(o: object): boolean; }
const open = new Map<string, Panel>();
const WIDTH = 380;
function shut(key: string) { const p = open.get(key); open.delete(key); try { p?.close(); } catch { /* already gone */ } }
function panel(key: string, o: any): { p: Panel; x: number; y: number; } | null {
    shut(key);
    const size = ui.windowSize?.(), step = open.size % 5 * 26;
    const x = size ? Math.max(12, Math.round((size.width - WIDTH) / 2) + step) : 300 + step, y = size ? Math.max(60, Math.round(size.height * .28) + step) : 180 + step;
    try {
        const p: Panel = ui.showFloatingPanel({ width: WIDTH, minimizable: false, ...o, x, y, onClose: () => { if (open.get(key) === p) open.delete(key); } });
        open.set(key, p);
        return { p, x, y };
    } catch (e) { log.warn("popup:", err(e)); return null; }
}
async function shake({ p, x, y }: { p: Panel; x: number; y: number; }) {
    for (let i = 0; i < 18 && alive; i++) {
        const far = 13 * (1 - i / 18);
        if (!p.move(Math.round(x + (i % 2 ? far : -far)), Math.round(y + (i % 4 < 2 ? far / 3 : -far / 3)))) return;
        await sleep(32);
    }
    p.move(x, y);
}

async function show(from: User, poke: Poke, m: any) {
    const name = nameOf(from), key = "from" + from.id, title = N("n_tytul", { name });
    const chat = () => { shut(key); go(`channels/@me/${m.channel_id}`); };
    const room = poke.channel ? await channel(poke.channel) : null, l = lang(S.jezykPowiadomien);
    if (!alive) return;
    const join = room?.guild ? () => { shut(key); go(`channels/${room.guild}/${room.id}`); } : poke.code ? () => { shut(key); go(`invite/${poke.code}`); } : null;
    const body = poke.text || (media(m) ? "" : N("n_bezTresci"));
    const sections: any[] = [];
    if (body) sections.push({ type: "text", text: body });
    if (media(m)) sections.push({ type: "text", text: "📎 " + X("media", "", l) });
    if (join) sections.push({ type: "text", title: "🔊 " + (room?.guild ? N("n_zaprasza", { name, kanal: room.name }) : N("n_zaprosSerwer", { name })), text: room?.guild ? room.guildName : "discord.gg/" + poke.code });
    sections.push({
        type: "buttons", align: "right", buttons: join
            ? [{ label: N("n_otworz"), onPress: chat }, { label: N("n_nieTeraz"), onPress: () => shut(key) }, { label: N("n_dolacz"), primary: true, onPress: join }]
            : [{ label: N("n_otworz"), onPress: chat }, { label: N("n_oddaj"), onPress: () => { shut(key); void compose(from.id); } }, { label: N("n_ok"), primary: true, onPress: () => shut(key) }],
    });
    const at = new Date(Date.parse(m.timestamp) || Date.now()), time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
    const shown = S.okno && ui.showFloatingPanel ? panel(key, { title: "👉 " + title, sections, header: [{ type: "text", text: time }] }) : null;
    if (shown) { if (S.trzesienie) void shake(shown); } else ui.notify({ title, body: body || "📎", image: avatar(from), durationMs: 12000, onPress: chat });
}

async function sample() {
    const my = me ?? { id: "1" };
    if (S.dzwiek) voice();
    await show({ id: my.id, username: "jpdidi" }, { text: T("p_przyklad") }, { channel_id: my.id });
}

// ================================================================= sending
const left = (id: string) => Math.max(0, Math.ceil(((lastTo.get(id) ?? 0) + S.odstepWysylania * 1000 - Date.now()) / 1000));

async function dm(id: string): Promise<string> {
    const r = await rows("SELECT json_extract(CAST(v AS TEXT), '$.id') AS id FROM channels WHERE k LIKE '00000000000000000000:%' AND json_extract(CAST(v AS TEXT), '$.type') = 1 AND json_extract(CAST(v AS TEXT), '$.recipient_ids[0]') = ?", id);
    return r[0]?.id ? String(r[0].id) : String((await api("POST", "/users/@me/channels", { recipients: [id] })).id);
}

/** My voice channel, plus a server invite (24 h) when this person is not on that server. */
async function invite(id: string): Promise<{ channel: string; code?: string; } | null> {
    const at = calls.get(myId());
    if (!at?.guild) return null;
    if (await onServer(id, [at.guild])) return { channel: at.channel };
    try {
        const code = (await api("POST", `/channels/${at.channel}/invites`, { max_age: 86400, max_uses: 0, temporary: false }))?.code;
        return code ? { channel: at.channel, code } : null;
    } catch (e) {
        log.warn("invite:", err(e));
        ui.toast(T("w_bladZapr"));
        return null;
    }
}

async function send(id: string, typed: string, withInvite: boolean = S.zapraszajNaKanal): Promise<boolean> {
    if (!myId()) { ui.toast(T("w_blad")); return false; }
    if (id === myId()) { ui.toast(T("w_siebie")); return false; }
    const wait = left(id);
    if (wait > 0) { ui.toast(T("w_odczekaj", { s: wait })); return false; }
    lastTo.set(id, Date.now());
    try {
        const name = nameOf(await user(id));
        const room = withInvite ? await invite(id) : null, chat = await dm(id);
        const sent = await api("POST", `/channels/${chat}/messages`, { content: write(typed, id, room), tts: false });
        if (sent?.id) mine.set(String(sent.id), id);
        if (mine.size > 200) mine.delete(mine.keys().next().value!);
        ui.toast(T("w_wyslano", { name }));
        return true;
    } catch (e) {
        lastTo.delete(id);
        log.error("send:", err(e));
        ui.toast(T("w_blad"));
        return false;
    }
}

async function compose(id: string) {
    if (id === myId()) return ui.toast(T("w_siebie"));
    const name = nameOf(await user(id)), at = calls.get(myId()), room = at?.guild ? await channel(at.channel) : null;
    const there = room ? await onServer(id, [room.guild]) : false, key = "to" + id;
    if (!alive) return;
    let typed = String(S.domyslnaTresc ?? ""), withInvite = !!S.zapraszajNaKanal;
    const sections = () => [
        { type: "text", text: T("w_podtytul") },
        { type: "field", title: T("w_tresc"), description: X("gif"), value: typed, multiline: true, onInput: (t: string) => { typed = t; } },
        ...(room ? [{ type: "switch", title: "🔊 " + T("w_zapros", { kanal: room.name }), description: there ? room.guildName : T("w_zaprosSerwer", { serwer: room.guildName }), value: withInvite, onToggle: (v: boolean) => { withInvite = v; open.get(key)?.update({ sections: sections() }); } }] : []),
        { type: "buttons", align: "right", buttons: [{ label: T("w_anuluj"), onPress: () => shut(key) }, { label: "👉 " + T("w_wyslij"), primary: true, onPress: () => {
            const wait = left(id);
            if (wait > 0) return ui.toast(T("w_odczekaj", { s: wait })); // the window and the text stay
            shut(key);
            void send(id, typed, withInvite);
        } }] },
    ];
    if (!ui.showFloatingPanel || !panel(key, { title: "👉 " + T("w_tytul", { name }), sections: sections() })) void send(id, typed);
}

// ================================================================= menus, command, events
let rowsOn: (() => void)[] = [];
function menus() {
    rowsOn.forEach(off => { try { off(); } catch { /* gone */ } });
    rowsOn = [];
    if (!ui.addMenuAction) return;
    const add = (o: object) => { try { rowsOn.push(ui.addMenuAction(o)); } catch (e) { log.warn("menu:", err(e)); } };
    const who = (c: any) => String(c.userId ?? c.id), other = (c: any) => who(c) !== myId();
    const block = (c: any) => { const now = tick("blocked", who(c)); user(who(c)).then(u => ui.toast(X(now ? "blocked" : "unblocked", nameOf(u)))); };
    add({ target: "user", label: "👉 " + T("m_zaczep"), visible: other, onPress: (c: any) => { void compose(who(c)); } });
    add({ target: "user", label: "⚡ " + T("m_szybka"), visible: other, onPress: (c: any) => { void send(who(c), String(S.domyslnaTresc ?? "")); } });
    // blocking only where there is something to block, so nobody's menu grows for nothing
    add({ target: "user", label: T("m_blokuj"), danger: true, visible: (c: any) => other(c) && hasPoke(who(c)) && !has("blocked", who(c)), onPress: block });
    add({ target: "user", label: X("unblock"), visible: (c: any) => has("blocked", who(c)), onPress: block });
    const server = (c: any) => String(c.guildId ?? c.id);
    const allow = (c: any) => ui.toast(X(tick("servers", server(c)) ? "serverOn" : "serverOff"));
    add({ target: "guild", label: "👉 " + T("m_serwer"), visible: (c: any) => S.odSerwerow && !has("servers", server(c)), onPress: allow });
    add({ target: "guild", label: "✓ " + T("m_serwer"), visible: (c: any) => S.odSerwerow && has("servers", server(c)), onPress: allow });
}

define();
menus();
try {
    phoenix.commands.register({
        name: "poke",
        description: "Poke someone like on TeamSpeak",
        options: [
            { name: "user", description: "Who to poke", type: "user", required: true },
            { name: "text", description: "Message (optional)", type: "text", maxLength: 500 },
        ],
        execute: (_: string, ctx: any) => { void send(String(ctx.options.user), String(ctx.options.text ?? S.domyslnaTresc ?? "")); },
    });
} catch (e) { log.warn("/poke:", err(e)); }

const on = (event: string, run: (p: any) => void) => {
    const sig = phoenix.gateway[event];
    if (!sig) return log.info("this Discord has no", event);
    phoenix.on(sig, (p: any) => { try { run(p); } catch (e) { log.warn(event + ":", err(e)); } });
};
on("messageCreate", m => { receive(m).catch(e => log.error("receive:", err(e))); });
on("messageReactionAdd", r => reaction(r.message_id, r.user_id, r.emoji));
on("messageReactionAddMany", r => (r.reactions ?? []).forEach((x: any) => (x.users ?? []).forEach((u: any) => reaction(r.message_id, u, x.emoji))));
on("readySupplemental", readVoice);
on("guildCreate", readVoice);
on("voiceStateUpdate", readVoice);
on("voiceStateUpdateBatch", readVoice);
on("passiveUpdateV2", p => {
    readVoice(p.updated_voice_states ?? [], String(p.guild_id ?? ""));
    (p.removed_voice_states ?? []).forEach((u: any) => calls.delete(String(u?.user_id ?? u)));
});
phoenix.onAccountSwitch?.(() => { me = null; calls.delete(myId()); void loadMe(); });
phoenix.onUnload(() => { alive = false; [...open.keys()].forEach(shut); stopVoice(); });
loadVoice();
void loadMe();
log.info("Poke", VERSION);
