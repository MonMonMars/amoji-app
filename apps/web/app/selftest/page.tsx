// Build-time self-test harness — runs a curated SUBSET of the vitest suite
// during static export and bakes the result into this page, so a human can
// read pass/fail from the deployed Pages URL without job-log access.
// Permanent health-check page.
//
// It is deliberately NOT the full suite. Next.js kills a static page that
// exceeds `staticPageGenerationTimeout` (60 s, 3 attempts) and that timeout
// FAILS the build; the full suite is ~441 files / ~170 s, which is how a
// fully-green merge at fa1865b4 failed to deploy on 2026-11-30. The contract
// is: this page may be less informative, it may never break the deploy. Every
// path below — not found, timeout, crash, red tests — renders text and
// returns. See lib/selftest-subset.ts for what is in the subset and why.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_REVISION } from '../../lib/revision';
import { scrubAbsolutePaths } from '../../lib/selftest-scrub';
import {
  SELFTEST_FULL_SUITE_URL,
  SELFTEST_SUBSET_FILES,
  SELFTEST_TIMEOUT_MS,
} from '../../lib/selftest-subset';

export const dynamic = 'force-static';
export const runtime = 'nodejs';

interface AssertionResult {
  fullName: string;
  status: string;
  failureMessages?: string[];
}
interface SuiteResult {
  name: string;
  status: string;
  message?: string;
  assertionResults?: AssertionResult[];
}
interface VitestJson {
  numTotalTests?: number;
  numPassedTests?: number;
  numFailedTests?: number;
  numFailedTestSuites?: number;
  testResults?: SuiteResult[];
}

interface SubsetRun {
  outcome: 'pass' | 'fail' | 'timeout' | 'unavailable' | 'crash';
  summary: string;
  failures: string[];
  detail: string;
  elapsedMs: number;
  filesReported: number;
  totalTests: number;
  failedTests: number;
}

function vitestEntry(): string | null {
  const candidates = [
    path.join(process.cwd(), 'node_modules', 'vitest', 'vitest.mjs'),
    path.resolve(process.cwd(), '..', '..', 'node_modules', 'vitest', 'vitest.mjs'),
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

/** How many test files the repo actually has, so "N of M" stays honest. */
function totalTestFiles(): number | null {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), 'tests'))
      .filter((f) => /\.test\.tsx?$/.test(f)).length;
  } catch {
    return null;
  }
}

function runSubset(entry: string): Promise<{ code: number; stdout: string; stderr: string; timedOut: boolean }> {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [
        entry,
        'run',
        // The thread pool keeps every worker inside this process tree, so the
        // timeout below kills the whole run rather than orphaning children.
        '--pool=threads',
        '--reporter=json',
        // `--silent` would swallow the positional file filters; be explicit.
        '--silent=true',
        ...SELFTEST_SUBSET_FILES,
      ],
      {
        cwd: process.cwd(),
        timeout: SELFTEST_TIMEOUT_MS,
        killSignal: 'SIGKILL',
        maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, CI: 'true' },
      },
      (err, stdout, stderr) => {
        // `timeout` kills the child with `killSignal` and hands back an error
        // whose `killed` is true (verified on Windows: killed=true,
        // signal=SIGKILL, code=null). A non-zero exit from failing tests also
        // sets `err`, so the presence of `err` alone is NOT a timeout.
        const timedOut = Boolean(err && (err as { killed?: boolean }).killed);
        resolve({
          code: err ? 1 : 0,
          stdout: String(stdout),
          stderr: String(stderr),
          timedOut,
        });
      },
    );
  });
}

function extractJson(stdout: string): { json: VitestJson | null; error: string } {
  // The JSON reporter writes one object, and its first key is
  // `numTotalTestSuites`. Prefer that anchor over a bare `{` so any stray
  // brace in earlier stdout cannot shift the slice; fall back to `{` only if
  // the anchor is missing. Either way a parse failure renders text, never a
  // throw and never a build error.
  const marker = stdout.indexOf('{"numTotalTestSuites"');
  const start = marker >= 0 ? marker : stdout.indexOf('{');
  const end = stdout.lastIndexOf('}');
  if (start < 0 || end <= start) return { json: null, error: 'no JSON object in vitest stdout' };
  try {
    return { json: JSON.parse(stdout.slice(start, end + 1)) as VitestJson, error: '' };
  } catch (e) {
    return { json: null, error: String(e) };
  }
}

function failuresFrom(json: VitestJson): string[] {
  const failures: string[] = [];
  for (const s of json.testResults ?? []) {
    if (s.status !== 'failed') continue;
    if (Array.isArray(s.assertionResults) && s.assertionResults.length > 0) {
      for (const a of s.assertionResults) {
        if (a.status === 'failed') {
          // Scrub BEFORE slicing: the failure text carries stack traces with
          // absolute checkout paths, and a 2000-char slice can cut through one.
          const message = (a.failureMessages ?? []).join('\n');
          failures.push(`✗ ${scrubAbsolutePaths(s.name)} › ${a.fullName}\n${scrubAbsolutePaths(message).slice(0, 2000)}`);
        }
      }
    } else {
      const message = s.message ?? '(no message)';
      failures.push(`✗ ${scrubAbsolutePaths(s.name)} (suite failed to run)\n${scrubAbsolutePaths(message).slice(0, 2000)}`);
    }
  }
  return failures;
}

async function collect(): Promise<SubsetRun> {
  const base: SubsetRun = {
    outcome: 'crash',
    summary: '',
    failures: [],
    detail: '',
    elapsedMs: 0,
    filesReported: 0,
    totalTests: 0,
    failedTests: 0,
  };
  const entry = vitestEntry();
  if (!entry) {
    return { ...base, outcome: 'unavailable', summary: '❔ vitest is not installed in this checkout — the subset cannot run here.' };
  }
  const startedAt = Date.now();
  try {
    const { code, stdout, stderr, timedOut } = await runSubset(entry);
    const elapsedMs = Date.now() - startedAt;
    if (timedOut) {
      return {
        ...base,
        outcome: 'timeout',
        elapsedMs,
        summary: `⏱ subset hit its ${Math.round(SELFTEST_TIMEOUT_MS / 1000)} s budget and was stopped. This is NOT a test failure and NOT a build failure — read the CI run for the full result.`,
      };
    }
    const { json, error } = extractJson(stdout);
    if (!json) {
      return {
        ...base,
        outcome: 'crash',
        elapsedMs,
        summary: `❌ could not parse the subset result (${scrubAbsolutePaths(error)}) — exit ${code}`,
        // Scrub the whole tail before slicing, for the same reason as above.
        detail:
          '——— stdout tail ———\n' +
          scrubAbsolutePaths(stdout).slice(-4000) +
          '\n——— stderr tail ———\n' +
          scrubAbsolutePaths(stderr).slice(-4000),
      };
    }
    const ok = code === 0 && (json.numFailedTests ?? 0) === 0 && (json.numFailedTestSuites ?? 0) === 0;
    const failures = failuresFrom(json);
    const filesReported = json.testResults?.length ?? 0;
    return {
      outcome: ok ? 'pass' : 'fail',
      summary: `${ok ? '✅ PASS' : '❌ FAIL'} — ${json.numPassedTests ?? 0}/${json.numTotalTests ?? 0} tests passed · ${json.numFailedTests ?? 0} failed · ${json.numFailedTestSuites ?? 0} failed suites · ${filesReported} files, ${(elapsedMs / 1000).toFixed(1)} s`,
      failures,
      detail: failures.length === 0 && !ok ? '——— stderr ———\n' + scrubAbsolutePaths(stderr).slice(-3000) : '',
      elapsedMs,
      filesReported,
      totalTests: json.numTotalTests ?? 0,
      failedTests: json.numFailedTests ?? 0,
    };
  } catch (e) {
    return {
      ...base,
      outcome: 'crash',
      elapsedMs: Date.now() - startedAt,
      summary: '❌ subset harness crashed while running: ' + scrubAbsolutePaths(String(e)).slice(0, 500),
    };
  }
}

export default async function SelfTestPage() {
  // The page MUST render. `collect` already returns (never throws) on every
  // outcome, but a harness-level throw here would fail static export for this
  // route, which is exactly the failure mode this page exists to prevent — so
  // there is a second, outer net.
  let run: SubsetRun;
  try {
    run = await collect();
  } catch (e) {
    run = {
      outcome: 'crash',
      summary: '❌ the self-test harness itself crashed: ' + scrubAbsolutePaths(String(e)).slice(0, 500),
      failures: [],
      detail: '',
      elapsedMs: 0,
      filesReported: 0,
      totalTests: 0,
      failedTests: 0,
    };
  }
  const total = totalTestFiles();
  const subsetSize = SELFTEST_SUBSET_FILES.length;
  const ofTotal = total === null ? `${subsetSize} files` : `${subsetSize} of ${total} test files`;
  const budgetSeconds = Math.round(SELFTEST_TIMEOUT_MS / 1000);
  return (
    <main
      style={{
        background: '#0b0b12',
        color: '#e8e8f0',
        minHeight: '100vh',
        padding: 24,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 13,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}
      aria-labelledby="amoji-selftest-title">
      <h1 id="amoji-selftest-title" style={{ fontSize: 18, marginBottom: 8 }}>Amoji self-test</h1>
      <p style={{ marginBottom: 8 }}>{`Revision ${APP_REVISION} — baked into this page when it was exported.`}</p>
      <p style={{ marginBottom: 8 }}>
        {`SUBSET — ${ofTotal}. This page runs the highest-value invariants only, not the whole suite.`}
      </p>
      <p style={{ marginBottom: 16 }}>{run.summary}</p>
      <section style={{ marginBottom: 16 }}>
        <p>{`What a green line here proves: the artifact you are reading still obeys the curated checks in lib/selftest-subset.ts (poke motion, voice wiring, reply hygiene, news, volume, revision stamp, i18n string hygiene).`}</p>
        <p>{`What it does NOT prove: the other ${total === null ? 'several hundred' : Math.max(total - subsetSize, 0)} test files. The full suite runs in CI for every push, and locally with: cd apps/web; npm test`}</p>
        <p>
          {'Full suite for this commit: '}
          <a href={SELFTEST_FULL_SUITE_URL} style={{ color: '#8ab4ff' }}>
            {SELFTEST_FULL_SUITE_URL}
          </a>
        </p>
        <p>{`Budget: the run is stopped at ${budgetSeconds} s. Next.js allows 60 s per page before it would fail the export, so a slow or stuck test here can never break the deploy — it only makes this page say so.`}</p>
        {run.outcome === 'pass' || run.outcome === 'fail' ? (
          <p>{`Measured: ${run.filesReported} files, ${run.totalTests} tests, ${(run.elapsedMs / 1000).toFixed(1)} s of the ${budgetSeconds} s budget.`}</p>
        ) : null}
      </section>
      {run.failures.length > 0 && <section>{run.failures.join('\n\n—————\n\n')}</section>}
      {run.detail ? <section>{run.detail}</section> : null}
    </main>
  );
}
