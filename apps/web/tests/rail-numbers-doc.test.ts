/**
 * `docs/RAIL_NUMBERS.md` must never drift from the app.
 *
 * Owner 2026-12-08 03:10: "Keep them but show all the buttons outside on the
 * chat room. And show them with number. So I can select which one to stay."
 * He prunes by number, so a table that disagrees with the chips is worse than no
 * table at all.
 *
 * The doc is generated from `renderRailNumbersDoc()`. Regenerate with
 *
 *   node scripts/gen-rail-numbers.mjs
 *
 * which runs THIS file with `RAIL_NUMBERS_WRITE=1` (write) instead of the default
 * compare mode. Numbers themselves are pinned by
 * `tests/rail-numbers.test.ts`; this suite pins the FILE.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { renderRailNumbersDoc } from '../lib/rail-numbering';

const web = join(__dirname, '..');
const docPath = join(web, '..', '..', 'docs', 'RAIL_NUMBERS.md');

if (process.env.RAIL_NUMBERS_WRITE === '1') {
  writeFileSync(docPath, renderRailNumbersDoc(), 'utf8');
}

describe('docs/RAIL_NUMBERS.md is generated, not written by hand', () => {
  it('exists where the owner-facing docs live', () => {
    expect(existsSync(docPath), docPath).toBe(true);
  });

  it('matches the code byte-for-byte (regenerate: node scripts/gen-rail-numbers.mjs)', () => {
    const onDisk = readFileSync(docPath, 'utf8').replace(/\r\n/g, '\n');
    expect(onDisk).toBe(renderRailNumbersDoc());
  });

  it('tells a future agent how to regenerate it', () => {
    const onDisk = readFileSync(docPath, 'utf8');
    expect(onDisk).toContain('node scripts/gen-rail-numbers.mjs');
    expect(onDisk).toContain('GENERATED FILE — DO NOT EDIT BY HAND');
    // Both numbering schemes are explained where he will look for them.
    expect(onDisk).toContain('bare `1…27`');
    expect(onDisk).toContain('bare `2, 4, 5, 7, 9, 11, 12`');
    // J-135: the V strip is retired, and the doc says so instead of implying it
    // is still painted.
    expect(onDisk).toContain('RETIRED 2026-12-13');
  });

  it('is sorted by number in both tables and mentions its own count', () => {
    const onDisk = readFileSync(docPath, 'utf8');
    const nums = [...onDisk.matchAll(/^\| P(\d+) \|/gm)].map((m) => Number(m[1]));
    expect(nums.length).toBeGreaterThan(100);
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(new Set(nums).size).toBe(nums.length);
    const voiceNums = [...onDisk.matchAll(/^\| V(\d+) \|/gm)].map((m) => Number(m[1]));
    expect(voiceNums).toEqual([...voiceNums].sort((a, b) => a - b));
    expect(onDisk).toContain(`## Pose library — ${nums.length} rows`);
    expect(onDisk).toContain(`## Poke-voice library — ${voiceNums.length} rows`);
  });
});
