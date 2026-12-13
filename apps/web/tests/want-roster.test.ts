import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRemoteModelUrl } from '../../../scripts/lib/model-source.mjs';
import { CHARACTERS } from '../lib/prefs';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROSTER_PATH = path.resolve(here, '../lib/want-roster.json');
const WANT_DIR = path.resolve(here, '../public/models/want');
const FETCHER = path.resolve(here, '../../../scripts/fetch-want-vrms.mjs');

const roster = JSON.parse(fs.readFileSync(ROSTER_PATH, 'utf8')) as {
  releaseTag: string;
  cdn?: { base: string };
  characters: {
    id: string;
    libraryId: string;
    name: string;
    gender: 'female' | 'male';
    modelFile: string;
    imageFile: string;
    modelUrl: string;
    imageUrl: string;
    persona?: string;
    tagline?: { en: string; yue: string; zh: string; ja: string };
    castNo?: number;
    retired?: boolean;
  }[];
};
const live = roster.characters.filter((c) => !c.retired);
const CDN_HOST = new URL(roster.cdn!.base).hostname;

describe('want roster model sources', () => {
  it('ids and model URLs are unique across the roster', () => {
    expect(new Set(live.map((c) => c.id)).size).toBe(live.length);
    expect(new Set(live.map((c) => c.modelUrl)).size).toBe(live.length);
  });

  it('every model URL is either a CDN https URL or an existing local want/ file', () => {
    const wantDirHasFiles =
      fs.existsSync(WANT_DIR) && fs.readdirSync(WANT_DIR).some((f) => f.endsWith('.vrm'));

    for (const c of live) {
      if (isRemoteModelUrl(c.modelUrl)) {
        // CDN entries: absolute https on the roster's declared CDN host.
        expect(c.modelUrl, c.id).toMatch(new RegExp(`^https://${CDN_HOST.replace(/\./g, '\\.')}/`));
        expect(c.modelUrl.endsWith(`/${c.modelFile}`), c.id).toBe(true);
      } else {
        // Release-hosted entries: a relative path the fetcher downloads.
        expect(c.modelUrl, c.id).toBe(`want/${c.modelFile}`);
        expect(c.modelUrl, c.id).toMatch(/^want\/[a-z0-9-]+\.vrm$/);
        // Only enforced when the build-time download has populated the dir
        // (a fresh checkout keeps want/ empty and gitignored).
        if (wantDirHasFiles) {
          const file = path.join(WANT_DIR, c.modelFile);
          expect(fs.existsSync(file), `${c.id} missing ${c.modelFile}`).toBe(true);
          expect(fs.statSync(file).size).toBeGreaterThan(1000);
        }
      }
    }
  });

  it('CDN-hosted entries are played from the CDN, not downloaded into Pages', () => {
    const remote = live.filter((c) => isRemoteModelUrl(c.modelUrl));
    expect(remote.length).toBeGreaterThan(0);
    // The 41 owner-selected entries added 2026-12-05 are female-first. The
    // original release cast joined them on the CDN in J-088, so "remote" is no
    // longer female-only — pin the batch, not the transport.
    // J-106 (2026-12-13): badges 88–98 are the 11 MALES the owner added, so the
    // gender pin is scoped to the batches that really were female.
    for (const c of live.filter((x) => x.castNo !== undefined && x.castNo <= 87)) {
      expect(c.gender, c.id).toBe('female');
    }
    // J-106 (2026-12-13): badges 88–98 are the 11 MALES the owner added.
    for (const c of live.filter((x) => x.castNo !== undefined && x.castNo >= 88 && x.castNo <= 98)) {
      expect(c.gender, c.id).toBe('male');
    }
    // J-108 (2026-12-13): the owner's batch is males first (101–144) then
    // females (145–188). 99/100 belong to the hand-maintained 2D faces and are
    // deliberately absent from the roster, so the batch starts after them.
    // J-119 (2026-12-13): the owner corrected character 111 (a369-kireinaabon)
    // to female — 「character 111 is female」 — so the "males first" half of the
    // batch has exactly one documented exception. It is pinned, not skipped:
    // 111 must be female and every other card in 101–144 must stay male.
    for (const c of live.filter((x) => x.castNo !== undefined && x.castNo >= 101 && x.castNo <= 144 && x.castNo !== 111)) {
      expect(c.gender, c.id).toBe('male');
    }
    expect(live.find((c) => c.castNo === 111)?.gender, 'badge 111').toBe('female');
    for (const c of live.filter((x) => x.castNo !== undefined && x.castNo >= 145 && x.castNo <= 188)) {
      expect(c.gender, c.id).toBe('female');
    }
    const badges = live.filter((c) => c.castNo !== undefined).map((c) => c.castNo!);
    expect(new Set(badges).size).toBe(badges.length);
    expect(Math.max(...badges)).toBe(186);
    expect(badges).not.toContain(99);
    expect(badges).not.toContain(100);

    // The fetcher's guard is the shared predicate, not a re-typed regex.
    const src = fs.readFileSync(FETCHER, 'utf8');
    expect(src).toContain('isRemoteModelUrl');
    expect(src).toContain('continue');
    expect(src).not.toContain('download(c.modelUrl');
  });

  it('the fetch predicate treats CDN URLs as remote and want/ paths as local', () => {
    expect(isRemoteModelUrl(`https://${CDN_HOST}/vrm/a154-mayu.vrm`)).toBe(true);
    expect(isRemoteModelUrl('http://example.test/x.vrm')).toBe(true);
    expect(isRemoteModelUrl('want/a154-mayu.vrm')).toBe(false);
    expect(isRemoteModelUrl(undefined)).toBe(false);
  });

  it('new characters carry distinct, kid-safe personas and 4-language taglines', () => {
    const added = live.filter((c) => c.castNo !== undefined);
    expect(added.length).toBeGreaterThan(0);

    for (const c of added) {
      for (const lang of ['en', 'yue', 'zh', 'ja'] as const) {
        expect(c.tagline?.[lang], `${c.id}.${lang}`).toBeTruthy();
      }
      expect(c.persona!.length).toBeGreaterThan(20);
    }

    // No persona is copy-pasted across characters (roster + generated fallback).
    const personas = (CHARACTERS as { persona: string }[]).map((c) => c.persona);
    expect(new Set(personas).size).toBe(personas.length);
    expect(personas.length).toBe(live.length);
  });
});
