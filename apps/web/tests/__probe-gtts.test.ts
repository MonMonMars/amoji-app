import { describe, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const here = dirname(fileURLToPath(import.meta.url));
const WEB = join(here, "..");
const REPO = join(WEB, "..", "..");
const SRC = join(WEB, "lib/gtts.ts");
function findEsbuild(): string | null {
  const triple = `${process.platform}-${process.arch}`;
  const binName = process.platform === "win32" ? "esbuild.exe" : "esbuild";
  const store = join(REPO, "node_modules/.pnpm");
  const dir = readdirSync(store).find((d) => d.startsWith(`@esbuild+${triple}@`));
  if (!dir) return null;
  const c = join(store, dir, "node_modules", "@esbuild", triple, binName);
  return existsSync(c) ? c : null;
}
const JS = execFileSync(findEsbuild()!, [SRC, "--format=cjs", "--target=es2020", "--bundle", "--external:./audio-output", "--external:./playback-volume", "--external:./prefs", "--external:./speak-text", "--external:./speech"], { encoding: "utf8" });
describe("probe", () => {
  it("probe", async () => {
    const created: any[] = [];
    class A { src: string; playbackRate = 1; preservesPitch = true; preload = ""; volume = 1; paused = true; dataset: any = {}; onended: any = null; onerror: any = null; onplay: any = null;
      constructor(src: string) { this.src = src; created.push(this); }
      play() { this.paused = false; queueMicrotask(() => this.onplay?.()); return Promise.resolve(); }
      pause() { this.paused = true; } }
    const moduleObj = { exports: {} as any };
    const sandbox: any = { module: moduleObj, exports: moduleObj.exports,
      require: (id: string) => {
        if (id.includes("audio-output")) return { ensureCompanionPlaybackRoute: () => {}, pinDefaultOutput: () => {}, pinDefaultOutputAsync: () => Promise.resolve(), htmlAudioStartMode: () => "gesture-safe", startHtmlAudioOnDefaultSpeakers: (a: any) => a.play() };
        if (id.includes("playback-volume")) return { applyPlaybackVolume: () => {} };
        if (id.includes("speak-text")) return { stripVoicedGlyphs: (s: string) => s.replace(/[😀✨]/gu, "") };
        if (id.includes("speech")) return { followAudioElement: () => {} };
        return {};
      },
      Audio: A, URL: { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }, setTimeout, clearTimeout, queueMicrotask, Promise, console, Math, encodeURIComponent, decodeURIComponent, RegExp, Error, String };
    vm.createContext(sandbox); vm.runInContext(JS, sandbox);
    const api = moduleObj.exports as any;
    const text = "First 😀 part. Second ✨ part. Third part.";
    const progress: number[] = [];
    const done = api.speakGtts(text, { lang: "en", onProgress: (n: number) => progress.push(n) });
    for (let k = 0; k < 200; k++) {
      const a = created.find((x) => !x.paused && x.onended);
      if (a) { a.paused = true; a.onended(); }
      const s = await Promise.race([done.then(() => true).catch(() => true), new Promise((r) => setTimeout(() => r(false), 8))]);
      if (s) break;
    }
    const textOf = (a: any) => decodeURIComponent(/q=([^&]*)/.exec(a.src)?.[1] ?? "");
    console.log("reqs", JSON.stringify(created.map(textOf)));
    console.log("progress", JSON.stringify(progress));
    console.log("rests", JSON.stringify(progress.map((n) => text.slice(n))));
  }, 20000);
});
