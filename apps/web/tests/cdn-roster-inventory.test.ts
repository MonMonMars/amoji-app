/**
 * Offline inventory check for the CDN half of the cast (J-088).
 *
 * Why this exists: 42 characters moved from same-origin Pages files to
 * `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/<file>.vrm`. Their VRMs are
 * not in git and the Pages build no longer downloads them, so a mistyped URL
 * would cost a selectable character with no local copy to fall back to — the
 * failure this repo has lived through more than once.
 *
 * `server/amoji-cast-cdn/vrm-manifest.json` records what was actually deployed
 * and probed (HEAD 200, exact `Content-Length`, `Access-Control-Allow-Origin: *`,
 * `Accept-Ranges: bytes`). This spec pins the roster to that record. It is pure
 * and offline — no network call in CI: the manifest is the committed evidence.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isRemoteModelUrl } from '../../../scripts/lib/model-source.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const REPO = path.resolve(WEB, '..', '..');
const WANT_DIR = path.join(WEB, 'public', 'models', 'want');

interface RosterEntry {
  id: string;
  modelFile: string;
  modelUrl: string;
  retired?: boolean;
}

interface Manifest {
  base: string;
  keptSameOrigin: { id: string; modelFile: string; reason: string }[];
  rejectedBySize: { id: string; modelFile: string; bytes: number; limit: number; reason: string }[];
  notUploaded: { modelFile: string; reason: string }[];
  vrm: Record<string, number>;
}

const roster = JSON.parse(fs.readFileSync(path.join(WEB, 'lib', 'want-roster.json'), 'utf8')) as {
  defaultCharacterId: string;
  characters: RosterEntry[];
};
const manifest = JSON.parse(
  fs.readFileSync(path.join(REPO, 'server', 'amoji-cast-cdn', 'vrm-manifest.json'), 'utf8')
) as Manifest;

const entries = roster.characters;
const remote = entries.filter((c) => isRemoteModelUrl(c.modelUrl));
const local = entries.filter((c) => !isRemoteModelUrl(c.modelUrl));
const manifestBase = manifest.base.replace(/\/$/, '');

describe('CDN inventory matches the roster', () => {
  it('every CDN model URL names a file recorded in the deployed manifest', () => {
    expect(remote.length).toBeGreaterThan(0);
    for (const c of remote) {
      expect(c.modelUrl, c.id).toBe(`${manifestBase}/vrm/${c.modelFile}`);
      expect(manifest.vrm[c.modelFile], `${c.id} (${c.modelFile}) not on the deployed CDN`).toBeGreaterThan(1000);
    }
  });

  it('every same-origin model is a declared exception, and a01-shino is one', () => {
    const kept = new Set(manifest.keptSameOrigin.map((k) => k.id));
    const rejected = new Set(manifest.rejectedBySize.map((k) => k.id));
    for (const c of local) {
      expect(
        kept.has(c.id) || rejected.has(c.id),
        `${c.id} is local but not declared keptSameOrigin/rejectedBySize`
      ).toBe(true);
      expect(c.modelUrl, c.id).toBe(`want/${c.modelFile}`);
    }
    expect(roster.defaultCharacterId).toBe('a01-shino');
    const shino = entries.find((c) => c.id === roster.defaultCharacterId);
    expect(shino?.modelUrl, 'default character must stay same-origin for first paint').toBe(
      'want/a01-shino.vrm'
    );
    expect(kept.size).toBe(manifest.keptSameOrigin.length);
  });

  it('records the size-rejected file instead of pretending it uploaded', () => {
    expect(manifest.rejectedBySize.length).toBe(1);
    const [a64] = manifest.rejectedBySize;
    expect(a64!.modelFile).toBe('a64-lily-lily-animeit.vrm');
    expect(a64!.bytes).toBeGreaterThan(a64!.limit);
    expect(manifest.vrm[a64!.modelFile], 'a64 was rejected and must not be on the CDN').toBeUndefined();
    expect(local.some((c) => c.modelFile === a64!.modelFile)).toBe(true);
  });

  it('never points a character at a licensing-removed file', () => {
    for (const dropped of manifest.notUploaded) {
      expect(entries.some((c) => c.modelFile === dropped.modelFile), dropped.modelFile).toBe(false);
    }
  });

  it('uses the recorded byte sizes when the gitignored want/ dir is populated', () => {
    const populated =
      fs.existsSync(WANT_DIR) && fs.readdirSync(WANT_DIR).some((f) => f.endsWith('.vrm'));
    if (!populated) return; // fresh checkout / CI download happens at build time
    for (const c of local) {
      const file = path.join(WANT_DIR, c.modelFile);
      if (!fs.existsSync(file)) continue;
      const recorded =
        manifest.vrm[c.modelFile] ??
        manifest.rejectedBySize.find((r) => r.modelFile === c.modelFile)?.bytes;
      expect(fs.statSync(file).size, `${c.modelFile} size drifted from the deployed record`).toBe(
        recorded
      );
    }
  });
});
