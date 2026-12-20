/*
 * Poke — część natywna: autoaktualizacja z GitHuba.
 *
 * Repozytorium ma  plugin/manifest.json  ({ "version": "1.2.0", "files": ["index.tsx", "voices/pl_woman.ogg", …] })
 * i pliki w  plugin/pokes/… . Pobieramy wszystkie do folderu tymczasowego, a dopiero gdy wszystkie dojdą,
 * nadpisujemy nimi src/userplugins/pokes (inne pliki i INNE WTYCZKI zostają nietknięte) i budujemy Vencorda.
 */

import { execFile } from "child_process";
import { IpcMainInvokeEvent } from "electron";
import { access, cp, mkdir, mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { dirname, isAbsolute, join, normalize } from "path";

const REPO_OK = /^[\w.-]+\/[\w.-]+$/;
const raw = (repo: string, sciezka: string) => `https://raw.githubusercontent.com/${repo}/main/plugin/${sciezka}`;

// tak samo jak wbudowany aktualizator Vencorda: dist/.. = folder ze źródłami
const VENCORD = join(__dirname, "..");
const WTYCZKA = join(VENCORD, "src", "userplugins", "pokes");
// do 1.3.0 wtyczka leżała w „zaczepki” — po przeniesieniu stary folder trzeba usunąć, inaczej Vencord zbuduje ją dwa razy
const STARY_FOLDER = join(VENCORD, "src", "userplugins", "zaczepki");

interface Manifest { version: string; files: string[]; }

async function manifest(repo: string): Promise<Manifest> {
    if (!REPO_OK.test(repo)) throw new Error("zła nazwa repozytorium (ma być właściciel/nazwa)");
    const r = await fetch(raw(repo, "manifest.json") + "?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(`GitHub odpowiedział ${r.status}`);
    const m = await r.json();
    if (typeof m?.version !== "string" || !Array.isArray(m.files)) throw new Error("nieprawidłowy manifest");
    return m;
}

function bezpieczna(sciezka: unknown): string {
    if (typeof sciezka !== "string" || !sciezka || isAbsolute(sciezka) || normalize(sciezka).split(/[\\/]/).includes(".."))
        throw new Error("podejrzana ścieżka w manifeście: " + String(sciezka));
    return sciezka;
}

export async function wersjaZdalna(_: IpcMainInvokeEvent, repo: string): Promise<string> {
    return (await manifest(repo)).version;
}

export async function aktualizuj(_: IpcMainInvokeEvent, repo: string): Promise<string> {
    const m = await manifest(repo);
    await access(join(VENCORD, "package.json")); // aktualizacja działa tylko w Vencordzie budowanym ze źródeł
    const tmp = await mkdtemp(join(tmpdir(), "zaczepki-"));
    try {
        for (const f of m.files.map(bezpieczna)) {
            const url = raw(repo, "pokes/" + f.split("/").map(encodeURIComponent).join("/"));
            const r = await fetch(url, { cache: "no-store" });
            if (!r.ok) throw new Error(`${f}: ${r.status}`);
            const cel = join(tmp, f);
            await mkdir(dirname(cel), { recursive: true });
            await writeFile(cel, Buffer.from(await r.arrayBuffer()));
        }
        await cp(tmp, WTYCZKA, { recursive: true, force: true });
        await usunStaryFolder();
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
    await zbuduj();
    return m.version;
}

/** Usuwa stary folder „zaczepki” tylko wtedy, gdy to na pewno nasza wtyczka (definePlugin z nazwą "Zaczepki"). */
async function usunStaryFolder() {
    try {
        const kod = await readFile(join(STARY_FOLDER, "index.tsx"), "utf8");
        if (STARY_FOLDER !== WTYCZKA && /name:\s*"(Zaczepki|Poke)"/.test(kod)) await rm(STARY_FOLDER, { recursive: true, force: true });
    } catch { /* nie ma starego folderu */ }
}

/** Instalator Poke-Setup.exe zapisuje, którym Node.js i pnpm zbudował Vencorda (przenośne, bez instalacji w systemie). */
interface Instalacja { node?: string; pnpm?: string; env?: Record<string, string>; }

async function instalacja(): Promise<Instalacja> {
    const appdata = process.env.APPDATA;
    if (!appdata) return {};
    try {
        return JSON.parse(await readFile(join(appdata, "Vencord", "Poke", "install.json"), "utf8"));
    } catch {
        return {};
    }
}

async function istnieje(p?: string) {
    if (!p) return false;
    try { await access(p); return true; } catch { return false; }
}

async function zbuduj(): Promise<void> {
    const ins = await instalacja();
    const wlasny = await istnieje(ins.node) && await istnieje(ins.pnpm);
    return new Promise((ok, blad) => {
        const gotowe = (err: Error | null, _out: string, stderr: string) =>
            err ? blad(new Error("pnpm build: " + String(stderr || err.message).slice(-400))) : ok();
        if (wlasny) {
            const env = { ...process.env, ...ins.env, PATH: dirname(ins.node!) + (process.platform === "win32" ? ";" : ":") + (process.env.PATH ?? "") };
            execFile(ins.node!, [ins.pnpm!, "build"], { cwd: VENCORD, env, windowsHide: true, timeout: 5 * 60_000 }, gotowe);
        } else {
            execFile(process.platform === "win32" ? "pnpm.cmd" : "pnpm", ["build"], { cwd: VENCORD, shell: true, windowsHide: true, timeout: 5 * 60_000 }, gotowe);
        }
    });
}
