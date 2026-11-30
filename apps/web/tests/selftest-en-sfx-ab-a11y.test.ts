import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { SELFTEST_SUBSET_FILES, SELFTEST_TIMEOUT_MS } from '../lib/selftest-subset';

const web = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(web, rel), 'utf8');

/**
 * Every module specifier a source file imports. Used to prove the export-time
 * subset cannot reach the network or spawn a process. Extracting specifiers
 * (rather than grepping raw text) keeps this check from matching its own
 * assertion literals when this file is itself in the subset.
 */
function specifiers(src: string): string[] {
  const out: string[] = [];
  const re = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
  for (let m = re.exec(src); m; m = re.exec(src)) out.push(m[1]!);
  return out;
}

const OFFLINE_FORBIDDEN = [
  'node:net', 'node:https', 'node:http', 'node:child_process', 'node:dns', 'node:tls',
];
const isForbiddenSpecifier = (s: string) =>
  OFFLINE_FORBIDDEN.includes(s) || /^(playwright|puppeteer)(\/|$)/.test(s);

// The /selftest page runs a curated SUBSET during static export. These checks
// are the contract that keeps it from ever failing the `pages` build:
//   · the page says on itself that it is a subset (not just in comments);
//   · it points at the CI run for the full suite;
//   · it never invokes vitest without file filters (that was the 2026-11-30
//     deploy failure: 441 files / ~170 s against a 60 s next cap);
//   · its budget stays well inside that cap;
//   · every file it names still exists, so a rename cannot silently turn the
//     page into "no tests found" on the next export.
describe('selftest page a11y + export budget', () => {
  const src = read('app/selftest/page.tsx');

  it('labels selftest main via titled h1', () => {
    expect(src).toContain('aria-labelledby="amoji-selftest-title"');
    expect(src).toContain('id="amoji-selftest-title"');
    expect(src).toContain('Amoji self-test');
  });

  it('says on the page that it is a subset and links the full CI suite', () => {
    expect(src).toContain('SUBSET —');
    expect(src).toContain('not the whole suite');
    expect(src).toContain('SELFTEST_FULL_SUITE_URL');
    expect(src).toContain('Full suite for this commit');
  });

  it('never runs the full suite during export', () => {
    expect(src).toContain('...SELFTEST_SUBSET_FILES');
    expect(src).toMatch(/'--silent=true'/);
    expect(src).not.toMatch(/\[\s*'run',\s*'--reporter=json',\s*'--silent'\s*\]/);
  });

  it('bounds the run well inside the 60 s static-page cap', () => {
    expect(SELFTEST_TIMEOUT_MS).toBeGreaterThan(0);
    expect(SELFTEST_TIMEOUT_MS).toBeLessThanOrEqual(30_000);
    expect(src).toContain('SELFTEST_TIMEOUT_MS');
  });

  it('keeps the subset a small, existing slice of the real suite', () => {
    expect(SELFTEST_SUBSET_FILES.length).toBeGreaterThan(5);
    expect(SELFTEST_SUBSET_FILES.length).toBeLessThan(60);
    expect(new Set(SELFTEST_SUBSET_FILES).size).toBe(SELFTEST_SUBSET_FILES.length);

    const testFilesOnDisk = readdirSync(join(web, 'tests')).filter((f) => /\.test\.tsx?$/.test(f));
    expect(testFilesOnDisk.length).toBeGreaterThan(SELFTEST_SUBSET_FILES.length);

    for (const rel of SELFTEST_SUBSET_FILES) {
      expect(rel.startsWith('tests/'), `${rel} must live under tests/`).toBe(true);
      expect(existsSync(join(web, rel)), `${rel} must exist`).toBe(true);
    }
  });

  it('the subset module itself imports nothing (no network, no subprocess)', () => {
    const subsetSrc = read('lib/selftest-subset.ts');
    const specs = specifiers(subsetSrc);
    expect(specs.every((s) => !isForbiddenSpecifier(s))).toBe(true);
    // It is a plain data module: no runtime imports at all.
    expect(specs).toEqual([]);
  });

  it('every file in the subset is offline-pure by its imports', () => {
    for (const rel of SELFTEST_SUBSET_FILES) {
      const specs = specifiers(read(rel));
      const bad = specs.filter(isForbiddenSpecifier);
      expect(bad, `${rel} imports ${bad.join(', ')}`).toEqual([]);
    }
  });

  it('renders text on every outcome, including a timeout and a harness throw', () => {
    // The contract: red tests / timeout / missing vitest / crash all return a
    // value that React can render. None of them throws out of the page.
    expect(src).toContain('timedOut');
    expect(src).toContain("outcome: 'timeout'");
    expect(src).toContain("outcome: 'unavailable'");
    expect(src).toContain("outcome: 'crash'");
    // One try/catch in collect, plus the outer net around the page body.
    expect(src).toContain('the self-test harness itself crashed');
  });
});

describe('en-sfx-ab main a11y', () => {
  it('labels en-sfx-ab main and select nav link', () => {
    const src = read('app/en-sfx-ab/page.tsx');
    expect(src).toContain('aria-labelledby="amoji-en-sfx-ab-title"');
    expect(src).toContain('id="amoji-en-sfx-ab-title"');
    expect(src).toContain('EN SFX sidecar A/B');
    expect(src).toContain('aria-label="Back to select"');
  });
});
