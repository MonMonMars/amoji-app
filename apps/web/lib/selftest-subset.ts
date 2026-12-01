/**
 * The curated SUBSET of the vitest suite that the deployed /selftest page
 * bakes in at static-export time.
 *
 * WHY IT IS A SUBSET, NOT THE SUITE
 * Next.js gives every statically generated page `staticPageGenerationTimeout`
 * seconds (60 by default) per attempt, three attempts, and a page that misses
 * it FAILS the whole `pages` build — see
 * `next/dist/export/worker.js` (`exportPageWithRetry`). The full suite is
 * ~441 files / ~3200 tests / ~170 s, so running it here made every merge's
 * deploy a wall-clock coin flip: on 2026-11-30 the merged, fully-green `pages`
 * run at fa1865b4 died on /selftest after three attempts and the live site
 * stayed on the previous revision until a manual rerun.
 *
 * THE CONTRACT THIS FILE ENFORCES
 * The page may fail to be *informative*. It may never fail the *build*.
 *   · the run is bounded by SELFTEST_TIMEOUT_MS, and a timeout renders an
 *     honest "budget expired" line instead of throwing;
 *   · a failing subset test renders as a red row on the page, never as a
 *     build error;
 *   · every file below is pure and offline: it reads shipped source, pins a
 *     value, or checks a string table. No network, no browser, no WebGL, no
 *     subprocess, no clock. (The poke tests build three.js math in-process and
 *     parse the repo's own seed-san.vrm from disk; the news tests inject a
 *     fake fetch and a fixed `now`; the audio tests install fake WebAudio
 *     objects. None of them opens a socket or spawns a process.)
 *
 * The complete suite still runs where it always did — `ci.yml` (`pnpm -r
 * test`) and locally (`cd apps/web; npm test`) — which is also where the page
 * points a human who needs the full picture.
 *
 * Keep this list small and boring. It exists to answer "is the shipped
 * artifact still obeying the decisions the owner already paid for?", not to
 * be a second CI.
 */
export const SELFTEST_SUBSET_FILES = [
  // revision / shell identity: the three-file stamp and the offline cache name
  'tests/sw.test.ts',
  'tests/live-revision.test.ts',
  // cast + stored picks survive a reload
  'tests/cast.test.ts',
  'tests/prefs-migration.test.ts',
  // poke motion: the frozen 45° blend, front/back convention, symmetric arms
  'tests/poke-motion-screen-space.test.ts',
  'tests/poke-front-back-convention.test.ts',
  'tests/poke-8way-fullbody.test.ts',
  'tests/arm-outward-symmetry.test.ts',
  // reply hygiene: no lone particle opener, no recited page chrome
  'tests/reply-no-lone-particle.test.ts',
  'tests/reply-sanity.test.ts',
  'tests/spoken-line-sanity.test.ts',
  // the Pixel no-repeat checklist (docs/AGENT_SMOKE.md)
  'tests/pixel-no-repeat.test.ts',
  // voice: one button one voice, male seeds present, Edge SSML budget
  'tests/voice-one-button-one-voice.test.ts',
  'tests/voice-relay-male-seeds.test.ts',
  'tests/edge-ssml.test.ts',
  'tests/edge-ssml-voice-budget.test.ts',
  // news: freshness window + never speak page chrome
  'tests/news-freshness-topic.test.ts',
  'tests/news-chrome-series.test.ts',
  // volume sliders + the speech duck that composes on top of them
  'tests/audio-levels.test.ts',
  'tests/bgm-duck-balance.test.ts',
  // i18n + a11y string hygiene
  'tests/string-table-hygiene.test.ts',
  'tests/no-hardcoded-english-attrs.test.ts',
  // the export surface itself, including this page's own contract
  'tests/seo-metadata.test.ts',
  'tests/selftest-en-sfx-ab-a11y.test.ts',
] as const;

/**
 * Hard wall-clock budget for the subset run inside the page.
 *
 * 60 s is Next's per-page generation cap (per attempt, 3 attempts) and missing
 * it fails the build. Measured on this 16-core Windows box while several other
 * agents were running: the whole 24-file subset completes in ~3.3 s including
 * vitest startup, so 25 s is >7x headroom and still well inside the cap. Even
 * a machine slow enough to hit this budget only produces an honest "budget
 * expired" line — the export still succeeds. Raising this must keep it well
 * under 60 s.
 */
export const SELFTEST_TIMEOUT_MS = 25_000;

/** Where a human goes for the full suite for the exact commit they are reading. */
export const SELFTEST_FULL_SUITE_URL =
  'https://github.com/MonMonMars/amoji-app/actions/workflows/ci.yml';
