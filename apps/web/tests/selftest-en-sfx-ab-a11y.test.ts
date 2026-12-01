import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { hasAbsolutePath, scrubAbsolutePaths } from '../lib/selftest-scrub';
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
    // A budget expiry must be described honestly: not a test failure, not a
    // build failure.
    expect(src).toContain('This is NOT a test failure');
    // One try/catch in collect, plus the outer net around the page body.
    expect(src).toContain('the self-test harness itself crashed');
  });

  it('never admits the subprocess / cwd-dependent tests the export build breaks', () => {
    // Evidence 2026-11-30: run inside `next build`, these fail because they
    // spawn a process or read the checkout — yet pass standalone in CI. Baking
    // them back into the subset would make the deployed page announce a false
    // red. They are named here on purpose so a future edit cannot quietly
    // re-add one without this test failing.
    const environmentHostile = [
      'tests/crisis-api-route.test.ts',
      'tests/repo-hygiene.test.ts',
    ];
    for (const rel of environmentHostile) {
      expect(
        SELFTEST_SUBSET_FILES as readonly string[],
        `${rel} must stay out of the export subset`,
      ).not.toContain(rel);
    }
  });
});

describe('baked selftest page is path-free', () => {
  const pageSrc = read('app/selftest/page.tsx');

  // Both shapes the 2026-11-30 export actually baked into out/selftest.html.
  const samples = [
    'at Object.<anonymous> (file:///D:/amoji-wt-bgmfix/apps/web/tests/x.test.ts:12:5)',
    'Error: boom\n    at D:\\amoji-wt-bgmfix\\node_modules\\vitest\\dist\\worker.js:1:1',
    '    at /home/runner/work/amoji-app/amoji-app/apps/web/tests/y.test.ts:3:9',
    'C:/Users/runneradmin/AppData/Local/Temp/x.ts',
    '\\\\build-server\\share\\checkout\\file.ts',
  ];

  it('scrubs file URLs, drive letters, UNC paths and CI roots', () => {
    for (const sample of samples) {
      const scrubbed = scrubAbsolutePaths(sample);
      expect(scrubbed, sample).toContain('<path>');
      expect(hasAbsolutePath(scrubbed), `still absolute: ${scrubbed}`).toBe(false);
      expect(scrubbed).not.toMatch(/file:\/\//i);
      expect(scrubbed).not.toMatch(/\b[A-Za-z]:[\\/]/);
    }
  });

  it('scrubs before slicing so a 2000-char cut cannot leave a path fragment', () => {
    // A long padding prefix deliberately puts the slice boundary inside a
    // Windows path; scrub-then-slice leaves `<path>`, slice-then-scrub would
    // leave a drive-letter fragment.
    const value = `${'x'.repeat(1990)} D:\\amoji-wt-bgmfix\\node_modules\\vitest\\dist\\worker.js:1:1`;
    const scrubbed = scrubAbsolutePaths(value).slice(0, 2000);
    expect(scrubbed).not.toMatch(/\b[A-Za-z]:[\\/]/);
    expect(hasAbsolutePath(scrubbed)).toBe(false);
  });

  it('the page scrubs every free-text channel before rendering', () => {
    // Intent in source: failure messages, suite messages and the stdout/stderr
    // tails all pass through the scrub before they are sliced for display.
    expect(pageSrc).toContain('scrubAbsolutePaths');
    expect(pageSrc).toMatch(/scrubAbsolutePaths\(message\)\.slice\(0, 2000\)/);
    expect(pageSrc).toMatch(/scrubAbsolutePaths\(stdout\)\.slice\(-4000\)/);
    expect(pageSrc).toMatch(/scrubAbsolutePaths\(stderr\)\.slice\(-4000\)/);
  });

  it('the built page (when present) contains no absolute path', () => {
    // A real build is not part of `npm test`, so this only runs when out/ was
    // produced locally or in the export job. The scrubbed-value tests above are
    // the deterministic guard; this is the end-to-end one.
    const built = join(web, 'out', 'selftest.html');
    if (!existsSync(built)) return;
    const html = readFileSync(built, 'utf8');
    // The two patterns the defect named. (`hasAbsolutePath` is not used on the
    // whole HTML because Next's flight payload legitimately contains escaped
    // backslash pairs, which look like UNC paths to that stricter matcher.)
    expect(html).not.toMatch(/file:\/\//i);
    expect(html).not.toMatch(/\b[A-Za-z]:[\\/][^\s"'<>()[\]{}]*/);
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
