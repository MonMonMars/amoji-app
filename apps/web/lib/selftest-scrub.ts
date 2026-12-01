/**
 * Path scrubbing for the baked /selftest page.
 *
 * The page embeds vitest failure text (stack traces, assertion messages,
 * stderr tails) verbatim. Those strings contain the machine that ran the export:
 * `file:///D:/amoji-wt-bgmfix/apps/web/tests/x.test.ts`,
 * `D:\amoji-wt-bgmfix\node_modules\vitest\...`,
 * `/home/runner/work/amoji-app/...`. Baking them means the published page:
 *
 *   · differs per machine and per CI runner, so it can never be asserted on;
 *   · leaks the local checkout path to anyone who opens the page.
 *
 * So every free-text channel is passed through `scrubAbsolutePaths()` BEFORE it
 * is sliced for display. Scrubbing first matters: slicing at 2000 chars first
 * can cut through an absolute path and leave a fragment that a simple grep no
 * longer recognises.
 *
 * The token `<path>` keeps the message readable ("expected <path> to contain …")
 * without revealing where the export ran. There is no attempt to make the text
 * machine-reproducible beyond that; a failure is still a failure.
 */

/** `file:///D:/…`, `file://D:/…`, `file:///home/…` — any URL form. */
const FILE_URL = /file:\/\/[^\s"'<>()[\]{}]+/gi;

/** Windows drive path: `D:\…`, `D:/…`. */
const DRIVE_PATH = /\b[A-Za-z]:[\\/][^\s"'<>()[\]{}]*/g;

/**
 * Well-known absolute roots a CI/export box reports in stack traces. UI routes
 * such as `/selftest` are deliberately NOT matched: only a known root prefix
 * followed by a separator, so a prose slash is left alone.
 */
const POSIX_ROOT =
  /(?:\/(?:home|Users|var|tmp|private|workspace|github|runner|builds|opt|mnt))(?:\/[^\s"'<>()[\]{}]*)+/g;

/** UNC path: `\\server\share\…`. */
const UNC_PATH = /\\\\[^\s"'<>()[\]{}]+/g;

/**
 * Replace absolute checkout paths with `<path>`. Idempotent, so it is safe to
 * run over an already-scrubbed value.
 */
export function scrubAbsolutePaths(text: string): string {
  if (!text) return text;
  return text
    .replace(FILE_URL, '<path>')
    .replace(DRIVE_PATH, '<path>')
    .replace(UNC_PATH, '<path>')
    .replace(POSIX_ROOT, '<path>');
}

/** True when text still contains something a path scrub should have removed. */
export function hasAbsolutePath(text: string): boolean {
  return (
    /file:\/\//i.test(text) ||
    /\b[A-Za-z]:[\\/][^\s"'<>()[\]{}]*/.test(text) ||
    /\\\\[^\s"'<>()[\]{}]+/.test(text) ||
    /(?:\/(?:home|Users|var|tmp|private|workspace|github|runner|builds|opt|mnt))(?:\/[^\s"'<>()[\]{}]*)+/.test(text)
  );
}
