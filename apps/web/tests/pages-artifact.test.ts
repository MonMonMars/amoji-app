/**
 * The Pages deploy-skip list is the one place where a size fix could delete a
 * character, which is the failure this repo has lived through more than once
 * (Bible rule 7: never silently drop owner assets; rule 9: size is not a reason
 * to touch what the owner chose).
 *
 * So the list is pinned from both sides:
 *   - no entry may name a model the roster can select, and
 *   - `scripts/assert-roster-shipped.mjs` fails the Pages build if any roster
 *     model is missing from `out/` (this test only pins the list itself, because
 *     the want VRMs are downloaded in CI and are not in a fresh checkout).
 *
 * It also pins the deploy durability fix: the 10-minute `actions/deploy-pages`
 * window was the thing that failed three times on 2026-12-09 while the build was
 * green. The action clamps any longer timeout to 600000 ms, so the fix is three
 * windows plus a loud give-up step; a future edit that drops back to one default
 * attempt has to fail here.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  PAGES_SKIP_DIRS,
  PAGES_SKIP_FILES,
  stripPagesDeadWeight,
} from '../scripts/store-bundle.mjs';
import { miniGameModelCandidates } from '../lib/minigames/companion';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '..');
const REPO = path.resolve(WEB, '..', '..');

interface RosterEntry {
  id: string;
  modelFile: string;
  modelUrl: string;
  retired?: boolean;
}

const roster: { characters: RosterEntry[] } = JSON.parse(
  fs.readFileSync(path.join(WEB, 'lib/want-roster.json'), 'utf8')
);

const local = roster.characters.filter((c) => !/^https?:\/\//.test(c.modelUrl));
const streamed = roster.characters.filter((c) => /^https?:\/\//.test(c.modelUrl));

describe('roster source of truth', () => {
  it('is the full live cast, local and CDN, with unique model files', () => {
    expect(roster.characters.length).toBeGreaterThan(0);
    expect(local.length + streamed.length).toBe(roster.characters.length);
    const files = local.map((c) => c.modelFile);
    expect(new Set(files).size).toBe(files.length);
  });

  it('keeps the retired entry in the roster instead of deleting history', () => {
    // a94-rita is muted/expressionless and removed from the picker, but its row
    // and its model stay in the release (roster comment) — a skip list must not
    // be the thing that removes it.
    const retired = roster.characters.filter((c) => c.retired);
    expect(retired.length).toBeGreaterThan(0);
    for (const c of retired) {
      expect(local.concat(streamed).some((x) => x.id === c.id)).toBe(true);
    }
  });
});

describe('Pages deploy-skip list', () => {
  it('never names a model the roster can select', () => {
    for (const c of local) {
      const rel = `models/${c.modelUrl}`;
      for (const dir of PAGES_SKIP_DIRS) {
        expect(
          rel === dir || rel.startsWith(`${dir}/`),
          `${c.id} (${rel}) is inside skipped dir ${dir}`
        ).toBe(false);
      }
      expect(PAGES_SKIP_FILES, `${c.id}`).not.toContain(rel);
    }
  });

  it('only skips the two AvatarSample files that licensing removed from the roster', () => {
    expect(PAGES_SKIP_FILES).toEqual([
      'models/want/a04-avatarsample-a.vrm',
      'models/want/a05-avatarsample-c.vrm',
    ]);
    // Proves the two are unreachable by the app, not merely unchosen.
    for (const rel of PAGES_SKIP_FILES) {
      expect(roster.characters.some((c) => `models/${c.modelUrl}` === rel)).toBe(false);
    }
  });

  it('skips only models/, where the runtime never builds a path to cast demos', () => {
    expect(PAGES_SKIP_DIRS).toEqual(['models/cast']);
    // The documented reason `models/cast/` is unreachable: the mini-game
    // companion accepts want-list and CDN models only, and rejects cast demos.
    expect(miniGameModelCandidates('cast/juno.vrm')).toEqual([]);
    expect(miniGameModelCandidates('want/a01-shino.vrm')).toEqual(['want/a01-shino.vrm']);
  });

  it('leaves the demo cast recorded in the manifest (nothing is silently dropped)', () => {
    const manifest = fs.readFileSync(path.join(WEB, 'public/models/ASSET_MANIFEST.md'), 'utf8');
    expect(manifest).toContain('local demo');
    expect(manifest).toContain('cast/fumiriya.vrm');
  });
});

describe('stripPagesDeadWeight', () => {
  it('removes exactly the dead weight and keeps roster models', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pagesize-out-'));
    try {
      const write = (rel: string, size: number) => {
        const target = path.join(out, rel);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, Buffer.alloc(size));
        return target;
      };
      const kept = write('models/want/a01-shino.vrm', 64);
      const keptSeed = write('models/seed-san.vrm', 32);
      write('models/cast/fumiriya.vrm', 16);
      write('models/cast/README.md', 8);
      const skippedExtra = write('models/want/a04-avatarsample-a.vrm', 4);
      write('models/want/a05-avatarsample-c.vrm', 2);

      const result = stripPagesDeadWeight(out);

      expect(result.dirs).toEqual(['models/cast']);
      expect(result.files).toEqual([
        'models/want/a04-avatarsample-a.vrm',
        'models/want/a05-avatarsample-c.vrm',
      ]);
      // 16 + 8 + 4 + 2
      expect(result.bytes).toBe(30);
      expect(fs.existsSync(path.join(out, 'models/cast'))).toBe(false);
      expect(fs.existsSync(skippedExtra)).toBe(false);
      expect(fs.existsSync(kept)).toBe(true);
      expect(fs.existsSync(keptSeed)).toBe(true);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });

  it('is a no-op on a tree that never had the files (CI, fresh clone)', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'pagesize-empty-'));
    try {
      fs.mkdirSync(path.join(out, 'models/want'), { recursive: true });
      fs.writeFileSync(path.join(out, 'models/want/a01-shino.vrm'), Buffer.alloc(8));
      const result = stripPagesDeadWeight(out);
      expect(result).toEqual({ dirs: [], files: [], bytes: 0 });
      expect(fs.existsSync(path.join(out, 'models/want/a01-shino.vrm'))).toBe(true);
    } finally {
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('Pages workflow durability', () => {
  const workflow = fs.readFileSync(path.join(REPO, '.github/workflows/pages.yml'), 'utf8');

  it('keeps three deploy attempts at the maximum the action enforces', () => {
    // 2026-12-09: the same 698.4 MB artifact synced in ~2 minutes and failed at
    // the 10-minute mark. `actions/deploy-pages@v4` clamps anything above
    // 600000 ms with "timeout value is greater than the allowed maximum", so the
    // durability fix is *more attempts*, not a longer one. A future edit that
    // drops back to a single default-timeout attempt has to fail here.
    expect(workflow).not.toContain('timeout: 1800000');
    const attempts = workflow.match(/uses: actions\/deploy-pages@v4/g) ?? [];
    expect(attempts.length).toBe(3);
    const windows = workflow.match(/timeout: 600000/g) ?? [];
    expect(windows.length).toBe(3);
  });

  it('retries a deploy that timed out or queued instead of failing the run', () => {
    expect(workflow).toContain('continue-on-error: true');
    expect(workflow).toContain("if: steps.deploy.outcome == 'failure'");
    expect(workflow).toContain('id: deploy_retry');
    expect(workflow).toContain('id: deploy_retry_2');
    // Three failed windows must still fail the job — a silent give-up is worse
    // than a red run, because the owner never learns the deploy did not land.
    expect(workflow).toContain('deploy gave up after three attempts');
    expect(workflow).toContain('exit 1');
  });

  it('never cancels an in-flight deploy for a newer push', () => {
    // 2026-12-09: with cancel-in-progress: true, run 48338622586 built green for
    // 6m45s and was cancelled inside its deploy job by the next push, so live sat
    // on `.402` while main reached `.406`. The deploy must be allowed to finish;
    // a newer run still replaces the pending one, so the last push wins.
    expect(workflow).toMatch(/concurrency:\s*\n\s*group: pages\s*\n(?:\s*#[^\n]*\n)*\s*cancel-in-progress: false/);
    expect(workflow).not.toMatch(/cancel-in-progress: true/);
  });

  it('asserts roster coverage before the artifact is uploaded', () => {
    expect(workflow).toContain('assert-roster-shipped.mjs');
    const assertAt = workflow.indexOf('assert-roster-shipped.mjs');
    const uploadAt = workflow.indexOf('actions/upload-pages-artifact');
    expect(assertAt).toBeGreaterThan(-1);
    expect(uploadAt).toBeGreaterThan(assertAt);
  });
});
