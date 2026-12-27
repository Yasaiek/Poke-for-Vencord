// poke.js against a pretend `phoenix` and the real message code of the Vencord plugin (no Discord, no windows, no sound):
//   node plugin/sunbird/test.mjs        (esbuild: POKE_ESBUILD or the one in Documents/Vencord)
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import vm from "node:vm";
import { createRequire } from "node:module"; import { DatabaseSync } from "node:sqlite"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const esbuild = require(process.env.POKE_ESBUILD || path.join(os.homedir(), "Documents", "Vencord", "node_modules", "esbuild"));
const JS = fs.readFileSync(path.join(HERE, "poke.js"), "utf8"), TSX = fs.readFileSync(path.join(HERE, "../pokes/index.tsx"), "utf8");
let bad = 0, all = 0; const ok = (c, m) => { all++; if (!c) { bad++; console.log("FAIL " + m); } };
const settle = async () => { for (let i = 0; i < 80; i++) await new Promise((r) => setImmediate(r)); };
const ME = "100000000000000001", ANN = "200000000000000002", BOB = "300000000000000003", EVE = "400000000000000004", G1 = "500000000000000005", G2 = "600000000000000006", V1 = "700000000000000007", V2 = "800000000000000008", DM = "900000000000000009";

// ---------- Vencord: the plugin's own functions, cut out of index.tsx
const cut = (a, b) => { const i = TSX.indexOf(a), j = TSX.indexOf(b, i); if (i < 0 || j < 0) throw new Error("not found in index.tsx: " + a); return TSX.slice(i, j); };
function vencord(id, { lang = "pl", has = [], link = true } = {}) {
  const code = `import { tl } from "../pokes/i18n"; const LINK_DOMYSLNY = ${JSON.stringify(TSX.match(/LINK_DOMYSLNY = "([^"]+)"/)[1])};
    ${cut("const ZNACZNIK", "/** ").split("\n").filter((l) => /ZNACZNIK|KONCOWKA/.test(l)).join("\n")}
    const settings = { store: { linkZaproszenia: ${link}, adresLinku: "" } }, UserStore = { getCurrentUser: () => ({ id: ${JSON.stringify(id)}, username: "v" }) }, jezykWiadomosci = () => ${JSON.stringify(lang)}, maPoke = new Map(${JSON.stringify(has.map((x) => [x, 1]))});
    ${cut("/** Link „Pobierz Poke”", "// ================================================================= media")}
    ${cut("interface Odczytana", "// ---------- baner")}
    globalThis.out = { zbudujWiadomosc, podpisOk, odczytajWiadomosc };`;
  const js = esbuild.buildSync({ stdin: { contents: code, resolveDir: HERE, loader: "ts" }, bundle: true, write: false, format: "iife", target: "es2022" }).outputFiles[0].text;
  const box = { crypto: globalThis.crypto, TextEncoder, console }; vm.runInNewContext(js, box); return box.out;
}

// ---------- Phoenix
const pad = (x) => x.padStart(20, "0"), hexStatus = (s) => { const f = (n, b) => [n << 3 | 2, b.length, ...b]; return Buffer.from([8, 1, 18, 2, 1, 2, ...f(11, f(1, f(1, [...Buffer.from(s)])))]); };
function phoenix({ id = ME, set = {}, store = {}, native = true, status = "online", panels = true, now = 0, cache = true, locale = "pl", fail = {}, on = "windows" } = {}) {
  const w = { t: Date.now() + now, api: [], toasts: [], panels: [], notes: [], menu: [], voice: [], urls: [], sleeps: [], logs: [], ev: {}, schema: null, cmd: null, store: { ...store }, set: { ...set }, unload: null };
  const db = new DatabaseSync(":memory:"); for (const t of ["users", "relationships", "channels", "guilds", "members", "user_settings_proto"]) db.exec(`CREATE TABLE ${t} (k TEXT PRIMARY KEY NOT NULL, v BLOB NOT NULL) WITHOUT ROWID`);
  const put = (t, k, v) => db.prepare(`INSERT OR REPLACE INTO ${t} VALUES (?, ?)`).run(k, Buffer.isBuffer(v) ? v : Buffer.from(JSON.stringify(v))); w.put = put;
  if (cache) {
    put("users", pad(ANN), { id: ANN, username: "ann", global_name: "Ann", avatar: "abc" }); put("users", pad(BOB), { id: BOB, username: "bob", global_name: null, avatar: null }); put("users", pad(EVE), { id: EVE, username: "eve" });
    put("relationships", pad(ANN), { id: ANN, type: 1 }); put("relationships", pad(EVE), { id: EVE, type: 2 });
    put("channels", pad("0") + ":" + pad(DM), { id: DM, type: 1, recipient_ids: [ANN] }); put("channels", pad(G1) + ":" + pad(V1), { id: V1, type: 2, name: "granie" }); put("channels", pad(G1) + ":" + pad(V2), { id: V2, type: 2, name: "afk" });
    put("guilds", pad(G1), { properties: { name: "Ekipa" } }); put("members", pad(G1) + ":" + pad(BOB), { user_id: BOB });
    put("user_settings_proto", "settings.preloaded", hexStatus(status));
  }
  const R = (s, b) => ({ ok: s < 300, status: s, text: () => b === null ? "" : JSON.stringify(b), json: () => { if (b === null) throw new SyntaxError("empty"); return JSON.parse(JSON.stringify(b)); } });
  const call = (m) => async (p, b) => { w.api.push([m, p, b]); for (const [k, v] of Object.entries(fail)) if (p.includes(k)) return R(v, { message: "no" });
    if (p.includes("/profile")) return R(200, { mutual_guilds: (w.mutual || []).map((x) => ({ id: x })) }); if (p === "/users/@me/channels") return R(200, { id: "990000000000000099" }); if (p.endsWith("/invites")) return R(200, { code: "aB3-x" });
    if (p.endsWith("/messages")) return R(200, { id: "77" + w.api.length }); if (m === "PUT") return R(204, null); return R(200, { id: p.split("/")[2], username: "api" }); };
  const px = {
    platform: on, log: { info: (...a) => w.logs.push(a.join(" ")), warn: (...a) => w.logs.push("WARN " + a.join(" ")), error: (...a) => w.logs.push("ERROR " + a.join(" ")) },
    storage: { get: (k) => w.store[k] === undefined ? undefined : JSON.parse(JSON.stringify(w.store[k])), set: (k, v) => { w.store[k] = JSON.parse(JSON.stringify(v)); } },
    here: () => ({ userId: id, channelId: null, guildId: null }), sleep: (ms) => new Promise((r) => w.sleeps.push({ at: w.t + ms, r })),
    settings: { define: (s) => { w.schema = s; const o = {}; for (const [k, d] of Object.entries(s)) { if (d.type === "button" || d.type === "notice") continue; if (d.type === "select" && !d.options.some((x) => x.value === d.default)) throw new Error("default of " + k); if (typeof d.title !== "string" || !d.title) throw new Error("title of " + k);
      Object.defineProperty(o, k, { get: () => k in w.set ? w.set[k] : d.default, ...(d.type === "text" ? {} : { set: (v) => { w.set[k] = v; } }) }); } return o; } },
    stores: { sql: async (q, ...a) => { if (!cache) throw new Error("no cache"); return db.prepare(q).all(...a).map((r) => ({ ...r })); } },
    discord: { me: async () => ({ id, username: "me", locale }), get: call("GET"), post: call("POST"), put: call("PUT") },
    gateway: Object.fromEntries(["messageCreate", "messageReactionAdd", "messageReactionAddMany", "readySupplemental", "guildCreate", "voiceStateUpdate", "voiceStateUpdateBatch", "passiveUpdateV2"].map((n) => [n, { n }])), on: (s, f) => { w.ev[s.n] = f; },
    commands: { register: (c) => { w.cmd = c; } }, onUnload: (f) => { w.unload = f; }, onAccountSwitch: () => {},
    ui: { toast: (t) => w.toasts.push(t), openUrl: (u) => w.urls.push(u), notify: (o) => { w.notes.push(o); return () => {}; }, windowSize: () => ({ width: 1200, height: 800 }), addMenuAction: (o) => { w.menu.push(o); return () => { w.menu = w.menu.filter((x) => x !== o); }; },
      ...(panels ? { showFloatingPanel: (o) => { const p = { ...o, open: true, moves: [] }; w.panels.push(p); return { close: () => { const was = p.open; p.open = false; return was; }, move: (x, y) => { if (p.open) p.moves.push([x, y]); return p.open; }, update: (u) => { if (p.open) Object.assign(p, u); return p.open; } }; } } : {}) },
    ...(native ? { native: { load: async (u, s) => { w.lib = [u, s]; if (native === "bad") throw new Error("refused"); return 0; }, call: (_, n, a) => { w.voice.push([n, a]); return "ok"; } } } : {}),
  };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(w.t); } static now() { return w.t; } }
  // only what QuickJS has: no TextEncoder, crypto, setTimeout, document
  vm.runInNewContext(JS, { phoenix: px, Date: D });
  w.go = async (ms) => { const end = w.t + ms; for (;;) { await settle(); w.sleeps.sort((a, b) => a.at - b.at); if (!w.sleeps.length || w.sleeps[0].at > end) break; const s = w.sleeps.shift(); w.t = Math.max(w.t, s.at); s.r(); } w.t = end; await settle(); };
  w.open = () => w.panels.filter((p) => p.open); w.buttons = (p) => p.sections.at(-1).buttons; w.press = async (p, i) => { w.buttons(p)[i].onPress(); await settle(); };
  w.msg = async (content, from = { id: ANN, username: "ann", global_name: "Ann" }, o = {}) => { w.ev.messageCreate({ id: String(Math.random()), channel_id: DM, channel_type: 1, author: from, content, timestamp: new Date(w.t).toISOString(), attachments: [], ...o }); await settle(); };
  w.sent = () => w.api.filter(([m, p]) => m === "POST" && p.endsWith("/messages")).map(([, p, b]) => ({ chat: p.split("/")[2], content: b.content }));
  w.row = (label, target = "user") => w.menu.find((m) => m.target === target && m.label.includes(label));
  w.warns = () => w.logs.filter((l) => /^(WARN|ERROR)/.test(l));
  return w;
}
const start = async (o) => { const w = phoenix(o); await w.go(100); return w; };
const LANGS = ["pl", "en", "de", "es", "fr", "uk", "ja"], TEXTS = ["wbijaj na kanał, gramy!", "", "**bold** <:x:1> 👨‍👩‍👧 zażółć", "two\nlines", "日本語 тест \u200b x", "x".repeat(600)];

// 1. Vencord → Phoenix
for (const lang of LANGS) for (const [i, text] of TEXTS.entries()) {
  const v = vencord(ANN, { lang, has: i % 2 ? [ME] : [] }), w = await start({ locale: lang }); const c = await v.zbudujWiadomosc(text, ME, i === 3 ? { kanal: V1 } : i === 4 ? { kanal: "710000000000000071", kod: "abc" } : {});
  await w.msg(c); const p = w.open()[0], want = text.trim().slice(0, 500);
  ok(p && p.title.includes("Ann") && (want ? p.sections[0].text === v.odczytajWiadomosc(c).tekst : p.sections[0].text.length > 3), `Vencord → Phoenix ${lang} #${i}`);
  ok(w.voice.length === 1 && w.voice[0].join() === `poke_play,${lang}_woman,70,0`, `voice ${lang} #${i}: ` + w.voice);
  ok(w.api.some(([m, u]) => m === "PUT" && u.includes(DM) && u.includes(encodeURIComponent("👀"))), "answers with 👀"); ok(!w.warns().length, "no warnings: " + w.warns());
  if (i === 3) { ok(p.sections[1].title.includes("#granie") && p.sections[1].text === "Ekipa", "invite to a channel I see"); await w.press(p, 2); ok(w.voice.at(-1).join() === `poke_open,discord://-/channels/${G1}/${V1}` && !w.open().length, "Join opens it"); }
  if (i === 4) { ok(p.sections[1].text === "discord.gg/abc", "invite to a server"); await w.press(p, 2); ok(w.voice.at(-1)[1] === "discord://-/invite/abc", "Join opens the invite"); }
}
// 2. Phoenix → Vencord
for (const lang of LANGS) for (const [i, text] of TEXTS.entries()) {
  const w = await start({ locale: lang, store: i % 2 ? { hasPoke: { [ANN]: 1 } } : {} }), v = vencord(ANN);
  w.cmd.execute("", { options: { user: ANN, text } }); await settle(); const s = w.sent()[0], r = s && v.odczytajWiadomosc(s.content);
  ok(s && s.chat === DM && r && r.tekst === text.trim().slice(0, 500).trim(), `Phoenix → Vencord ${lang} #${i}`);
  ok(s && await v.podpisOk(s.content, ME, ANN, w.t), "Vencord takes the signature"); ok(s && !await v.podpisOk(s.content, ME, BOB, w.t) && !await v.podpisOk(s.content, BOB, ANN, w.t) && !await v.podpisOk(s.content, ME, ANN, w.t + 20 * 60e3), "but not for others, nor later");
  ok(s.content.includes("📥") === !(i % 2) && (!s.content.includes("📥") || s.content.includes(`/z/${lang}.html`)), "download link only for people without Poke");
  // the same text built by both sides is the same message
  const other = await vencord(ME, { lang, has: i % 2 ? [ANN] : [] }).zbudujWiadomosc(text, ANN); if (i !== 4) ok(other.slice(0, -48) === s.content.slice(0, -48), `same message as Vencord's ${lang} #${i}`);
}
// 3. Phoenix ↔ Phoenix, and the 👀
{ const a = await start(), b = await start({ id: ANN, set: { odNieznajomych: true } }); a.row("Zaczep…").onPress({ userId: ANN }); await settle(); let p = a.open()[0];
  ok(p.title.includes("Zaczep Ann") && a.buttons(p).length === 2 && !p.sections.some((x) => x.type === "switch"), "send window, no invite outside voice"); p.sections[1].onInput("hej https://tenor.com/view/cat-1 "); await a.press(p, 1);
  const c = a.sent()[0].content; ok(c.split("\n")[1] === "> hej" && c.split("\n")[2] === "https://tenor.com/view/cat-1" && !a.open().length && a.toasts.at(-1) === "Zaczepka wysłana do Ann!", "text and a GIF on its own line, " + a.toasts);
  await b.msg(c, { id: ME, username: "me" }); ok(b.open()[0].sections[0].text === "hej" && b.open()[0].sections[1].text.startsWith("📎"), "Phoenix → Phoenix, says there is a GIF");
  a.ev.messageReactionAdd({ message_id: "771", user_id: BOB, emoji: { name: "👀" } }); await settle(); ok(!a.store.hasPoke, "someone else's 👀 means nothing");
  const id = "77" + (a.api.findIndex(([, u]) => u.endsWith("/messages")) + 1); a.ev.messageReactionAdd({ message_id: id, user_id: ANN, emoji: { name: "👀" } }); await settle(); ok(a.toasts.at(-1) === "👀 Zaczepka dotarła do Ann" && a.store.hasPoke[ANN], "👀 from Ann: it arrived");
  a.cmd.execute("", { options: { user: ANN } }); await settle(); ok(a.sent().length === 1 && a.toasts.at(-1).includes("15 s"), "too soon: " + a.toasts.at(-1)); await a.go(16e3); a.cmd.execute("", { options: { user: ANN } }); await settle(); ok(a.sent().length === 2 && !a.sent()[1].content.includes("📥"), "after the delay; no link for Ann now");
  a.ev.messageReactionAddMany({ message_id: "77" + (a.api.findLastIndex(([, u]) => u.endsWith("/messages")) + 1), reactions: [{ users: [ANN], emoji: { name: "👀" } }] }); await settle(); ok(a.toasts.filter((t) => t.startsWith("👀")).length === 2, "👀 sent in a bundle");
  a.cmd.execute("", { options: { user: ME } }); await settle(); ok(a.toasts.at(-1).includes("samego siebie") && a.sent().length === 2, "not myself"); ok(!a.warns().length && !b.warns().length, "no warnings " + a.warns() + b.warns()); }
// 4. who may poke
const from = async (id, o = {}, before) => { const w = await start(o); before && before(w); await w.msg(await vencord(id).zbudujWiadomosc("x", o.id || ME), { id, username: "u", avatar: "abc" }, o.m); return w; };
const shown = async (...a) => (await from(...a)).open().length === 1;
ok(await shown(ANN) && !await shown(BOB) && !await shown(EVE), "by default: friends, not strangers, not blocked"); ok(!await shown(ANN, { set: { odZnajomych: false } }) && !await shown(ANN, { set: { odbieranie: false } }), "friends off, all off");
ok(await shown(BOB, { set: { odNieznajomych: true } }) && !await shown(EVE, { set: { odNieznajomych: true, dozwoleni: EVE } }), "strangers on: still not those blocked on Discord"); ok(await shown(BOB, { set: { dozwoleni: `1, ${BOB}`, odZnajomych: false } }), "always allowed");
ok(await shown(BOB, { set: { odSerwerow: true } }) && await shown(BOB, { set: { odSerwerow: true, serwery: G1 } }) && !await shown(BOB, { set: { odSerwerow: true, serwery: G2 } }) && await shown(BOB, { set: { odSerwerow: true }, store: { servers: { [G1]: true } } }), "server members, any or picked servers");
ok(await shown("410000000000000041", { set: { odSerwerow: true, serwery: G2 } }, (w) => { w.mutual = [G2]; }) && !await shown("410000000000000041", { set: { odSerwerow: true } }), "someone the cache does not know: asks for the profile");
ok(!await shown(ANN, { set: { zablokowani: ANN } }) && !await shown(ANN, { store: { blocked: { [ANN]: true } } }) && await shown(ANN, { set: { zablokowani: ANN }, store: { blocked: { [ANN]: false } } }), "blocked in the settings or a menu; unblocked in a menu");
const V = (a, b, g = G1) => (w) => { w.ev.readySupplemental({ guilds: [{ id: G1, voice_states: [{ user_id: ME, channel_id: a }] }] }); if (b) w.ev.voiceStateUpdate({ guild_id: g, user_id: ANN, channel_id: b }); }, TV = { set: { tylkoInnyKanalVoice: true } };
ok(await shown(ANN, TV, V(V1, V2)) && !await shown(ANN, TV, V(V1, V1)) && !await shown(ANN, TV, V(V1, null)) && !await shown(ANN, TV, V(V1, V2, G2)) && !await shown(ANN, TV), "only from another voice channel of the same server");
// 5. forged, old, repeated, wrong place
{ const good = await vencord(ANN).zbudujWiadomosc("x", ME), w = await start(); await w.msg(good.slice(0, -48)); await w.msg(good.replace("> x", "> y")); await w.msg(good, { id: BOB, username: "b" }); await w.msg("👉 hej"); await w.msg(good, { id: ANN, username: "a", bot: true }); await w.msg(good, undefined, { guild_id: G1 }); ok(!w.panels.length && !w.voice.length && !w.store.hasPoke, "no signature, changed text, copied by someone else, plain text, a bot, a server channel");
  await w.msg(good, undefined, { channel_type: 3 }); ok(!w.panels.length, "a group chat"); await w.msg(good); ok(w.panels.length === 1, "the real one"); await w.msg(good); ok(w.panels.length === 1, "again within 10 s: a normal message"); await w.go(11e3); await w.msg(good); ok(w.panels.length === 2 && w.open().length === 1, "later: a new popup in place of the old one"); await w.go(20 * 60e3); await w.msg(good); ok(w.panels.length === 2, "older than 15 minutes"); }
{ const w = await start(); const c = await vencord(ANN).zbudujWiadomosc("x", ME); const m = { id: "5", channel_id: DM, author: { id: ANN, username: "ann" }, content: c, timestamp: new Date().toISOString() }; w.ev.messageCreate(m); w.ev.messageCreate(m); await settle(); ok(w.panels.length === 1 && w.voice.length === 1, "the same event twice, channel type from the cache"); }
// 6. do not disturb, sound, looks
{ let w = await from(ANN, { status: "dnd" }); ok(w.open().length === 1 && !w.voice.length, "do not disturb: no sound"); w = await from(ANN, { status: "dnd", set: { dnd: "ignoruj" } }); ok(!w.panels.length && !w.api.length, "do not disturb: ignored"); w = await from(ANN, { status: "dnd", set: { dnd: "normalnie" } }); ok(w.voice.length === 1, "do not disturb: as usual");
  w = await from(ANN, { set: { styl: "chime", glosnosc: 35, dzwonekPrzed: true } }); ok(w.voice[0][1] === "chime,35,1", "chime, volume"); w = await from(ANN, { set: { styl: "anime", jezykGlosu: "de" } }); ok(w.voice[0][1] === "ja_anime,70,0", "anime girl"); w = await from(ANN, { set: { styl: "man", jezykGlosu: "de" } }); ok(w.voice[0][1] === "de_man,70,0", "German man"); w = await from(ANN, { set: { dzwiek: false } }); ok(!w.voice.length && w.open().length === 1, "sound off");
  w = await from(ANN, { set: { potwierdzaj: false } }); ok(!w.api.length && w.open().length === 1, "no 👀 when off"); w = await from(ANN, { set: { okno: false } }); ok(!w.panels.length && w.notes.length === 1 && w.notes[0].image.includes(ANN), "popup off: a small notice"); w = await from(ANN, { panels: false }); ok(w.notes.length === 1, "older Sunbird: a small notice");
  w = await from(ANN); const p = w.open()[0]; ok(p.x === 410 && p.y === 224 && p.moves.length === 1, "in the middle, starts to shake"); await w.go(1500); ok(p.moves.length === 19 && p.moves.at(-1).join() === "410,224" && p.moves.every(([x, y]) => Math.abs(x - 410) < 15 && Math.abs(y - 224) < 6), "shakes and comes back"); w = await from(ANN, { set: { trzesienie: false } }); await w.go(1500); ok(!w.open()[0].moves.length, "shake off");
  w = await from(ANN); await w.press(w.open()[0], 0); ok(w.voice.at(-1).join() === `poke_open,discord://-/channels/@me/${DM}`, "Open chat, in this Discord"); w = await from(ANN, { native: false }); ok(w.open().length === 1 && !w.warns().length, "library not allowed: the popup all the same"); await w.press(w.open()[0], 0); ok(w.urls.join() === `discord://-/channels/@me/${DM}`, "the link goes through Windows"); w = await start({ native: false }); w.schema.podglad.onPress(); ok(w.toasts[0].includes("Allow Native Code"), "sound preview says why it is quiet");
  w = await start({ native: "bad" }); ok(w.warns().length === 1 && w.schema, "library that does not load"); w = await start({ on: "linux" }); ok(!w.lib, "no Windows library on Linux"); w = await start(); ok(/releases\/download\/v[\d.]+\/poke-voice\.dll$/.test(w.lib[0]) && /^[0-9a-f]{64}$/.test(w.lib[1]), "library pinned by its hash");
  w = await from(ANN); await w.press(w.open()[0], 1); ok(w.open().length === 1 && w.open()[0].title.includes("Zaczep u"), "Poke back"); w = await from(ANN); w.unload(); await w.go(2000); ok(!w.open().length && w.voice.at(-1)[0] === "poke_stop", "turned off: windows gone, silence");
  w = await start(); w.schema.przyklad.onPress(); await settle(); ok(w.open()[0].title.includes("jpdidi") && w.voice.length === 1, "sample poke"); }
// 7. sending with an invite, errors, no cache
{ const inVoice = (w) => w.ev.guildCreate({ id: G1, voice_states: [{ user_id: ME, channel_id: V1 }] }); let w = await start(); inVoice(w); w.row("Zaczep…").onPress({ id: BOB, userId: BOB }); await settle(); let p = w.open()[0]; const sw = p.sections.find((x) => x.type === "switch"); ok(sw && sw.title.includes("#granie") && sw.description === "Ekipa" && sw.value, "invite switch, Bob is on the server");
  await w.press(p, 1); let c = w.sent()[0]; ok(c.content.includes(`-# 🔊 <#${V1}>`) && !c.content.includes("discord.gg") && c.chat === "990000000000000099", "channel only; a new chat is opened"); w = await start(); inVoice(w); w.row("Szybka").onPress({ userId: ANN }); await settle(); c = w.sent()[0].content; ok(c.includes(`<#${V1}> · https://discord.gg/aB3-x`), "Ann is not on it: also a server invite"); ok(vencord(ANN).odczytajWiadomosc(c).kod === "aB3-x" && vencord(ANN).odczytajWiadomosc(c).kanal === V1, "Vencord reads the invite");
  w = await start(); inVoice(w); w.row("Zaczep…").onPress({ userId: ANN }); await settle(); p = w.open()[0]; p.sections[1].onInput("abc"); p.sections.find((x) => x.type === "switch").onToggle(false); ok(p.sections.find((x) => x.type === "switch").value === false && p.sections[1].value === "abc", "switch off, the text stays"); await w.press(p, 1); ok(!w.sent()[0].content.includes("🔊"), "sent without it");
  w = await start({ fail: { "/invites": 403 } }); inVoice(w); w.row("Szybka").onPress({ userId: ANN }); await settle(); ok(w.sent().length === 1 && !w.sent()[0].content.includes("🔊") && w.toasts[0].includes("zaproszeń"), "no right to invite: goes without"); w.ev.voiceStateUpdate({ guild_id: G1, user_id: ME, channel_id: null }); await w.go(16e3); w.row("Szybka").onPress({ userId: ANN }); await settle(); ok(w.api.filter(([, u]) => u.endsWith("/invites")).length === 1, "left voice: no invite");
  w = await start({ fail: { "/messages": 403 } }); w.row("Szybka").onPress({ userId: ANN }); await settle(); w.row("Szybka").onPress({ userId: ANN }); await settle(); ok(w.toasts.length === 2 && w.toasts.every((t) => t === "Nie udało się wysłać zaczepki") && !w.warns().join().includes(DM), "refused by Discord: said, may try again at once, no ids in the log");
  w = await start({ cache: false }); w.cmd.execute("", { options: { user: ANN, text: "x" } }); await settle(); ok(w.sent().length === 1 && w.toasts[0] === "Zaczepka wysłana do api!", "no cache: asks Discord"); }
// 8. menus and languages
{ const w = await start({ store: { hasPoke: { [ANN]: 1 } } }), vis = (id) => w.menu.filter((m) => m.target === "user" && m.visible({ userId: id })).length; ok(vis(ME) === 0 && vis(BOB) === 2 && vis(ANN) === 3, "menu rows: none on me, two on people, blocking where they have poked"); w.row("Blokuj").onPress({ userId: ANN }); await settle(); ok(w.store.blocked[ANN] && w.toasts.at(-1) === "Ann nie może cię już zaczepiać" && vis(ANN) === 3 && w.row("Odblokuj").visible({ userId: ANN }), "block"); w.row("Odblokuj").onPress({ userId: ANN }); await settle(); ok(w.store.blocked[ANN] === false && !w.row("Odblokuj").visible({ userId: ANN }), "unblock");
  w.schema.zablokowani.onChange(""); ok(!Object.keys(w.store.blocked).length, "a list typed anew wins"); const g = () => w.menu.filter((m) => m.target === "guild" && m.visible({ id: G1, guildId: G1 })); ok(!g().length, "server row only when it matters"); w.set.odSerwerow = true; ok(g().length === 1 && g()[0].label.startsWith("👉"), "server row"); g()[0].onPress({ guildId: G1 }); ok(g()[0].label.startsWith("✓") && w.store.servers[G1], "ticked"); w.schema.odNieznajomych.onChange(true); ok(w.set.odSerwerow === false, "strangers and servers: one of them"); }
{ const seen = new Set(); for (const l of LANGS) { const w = await start({ locale: l }); const t = JSON.stringify(w.schema, (k, v) => typeof v === "function" ? undefined : v) + w.menu.map((m) => m.label).join(); seen.add(t); ok(!/undefined|\{(name|kanal|serwer|s)\}/.test(t) && w.menu.length === 6 && w.store.lang === (l === "en" ? undefined : l), "texts " + l); } ok(seen.size === 7, "7 languages");
  const w = await start({ set: { jezykInterfejsu: "de" } }); ok(w.row("Anstupsen…"), "own language"); w.set.jezykInterfejsu = "fr"; w.schema.jezykInterfejsu.onChange("fr"); await w.go(200); ok(w.row("Poker…") && w.menu.length === 6 && w.schema.dzwiek.title === "Son", "changed at once: " + w.schema.dzwiek.title); const x = await start({ locale: "ko" }); ok(x.row("Poke…"), "unknown language: English"); }
console.log(bad ? `${bad} of ${all} failed` : `all ${all} ok`); process.exit(bad ? 1 : 0);
