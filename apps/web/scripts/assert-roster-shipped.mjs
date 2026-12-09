#!/usr/bin/env node
/**
 * Fail the Pages build if the export tree cannot serve the roster.
 *
 * Why this exists
 * ---------------
 * `scripts/store-bundle.mjs` drops the bytes in `PAGES_SKIP_DIRS` /
 * `PAGES_SKIP_FILES` from `apps/web/out` to keep the Pages artifact small
 * enough to sync (see the comment on those lists). That is the one place in this
 * repo where a "cleanup" can make a character disappear, which is the failure
 * the owner has already lived through several times. So the skip list is not
 * trusted: this script reads the roster source of truth and refuses to upload an
 * artifact that is missing any character's model.
 *
 * It also reports the tree size, because Pages file sync is timed: on
 * 2026-12-09 the 698.4 MB artifact synced in ~2 minutes (run 48332117012) but
 * 10+ minutes failed with "Timeout reached, aborting!" (runs 48314445170,
 * 48323175482). Published sites are capped at 1 GB by GitHub, so the ceiling is
 * a hard warning here, not a suggestion.
 *
 * Usage: node apps/web/scripts/assert-roster-shipped.mjs <outDir>
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGES_SKIP_DIRS, PAGES_SKIP_FILES } from "./store-bundle.mjs";

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.resolve(process.argv[2] ?? path.join(WEB_ROOT, "out"));
const rosterPath = path.join(WEB_ROOT, "lib", "want-roster.json");

const MIB = 1024 * 1024;
/** GitHub: "Published GitHub Pages sites may be no larger than 1 GB". */
const CEILING_MIB = 1024;
const WARN_MIB = 900;

if (!fs.existsSync(outDir)) {
  console.error(`[assert-roster] no export tree at ${outDir}`);
  process.exit(1);
}

const roster = JSON.parse(fs.readFileSync(rosterPath, "utf8"));
const skippedModel = [];

function isRelative(modelUrl) {
  return typeof modelUrl === "string" && modelUrl.length > 0 && !/^https?:\/\//.test(modelUrl);
}

const missing = [];
let local = 0;
let streamed = 0;

for (const c of roster.characters) {
  const model = c.modelUrl;
  if (!isRelative(model)) {
    streamed += 1;
    continue;
  }
  local += 1;
  const rel = `models/${model}`;
  // A skipped path must never be a roster model — that would delete a character.
  const skippedDir = PAGES_SKIP_DIRS.find((dir) => rel === dir || rel.startsWith(`${dir}/`));
  if (skippedDir || PAGES_SKIP_FILES.includes(rel)) {
    skippedModel.push(`${c.id} → ${rel}`);
    continue;
  }
  if (!fs.existsSync(path.join(outDir, rel))) missing.push(`${c.id} → ${rel}`);
}

if (skippedModel.length > 0) {
  console.error("[assert-roster] a selectable character's model is on the skip list:");
  for (const line of skippedModel) console.error(`  ${line}`);
  console.error("\nRemove it from PAGES_SKIP_DIRS / PAGES_SKIP_FILES in scripts/store-bundle.mjs.");
  process.exit(1);
}

if (missing.length > 0) {
  console.error(`[assert-roster] ${missing.length} selectable character(s) missing from ${outDir}:`);
  for (const line of missing.slice(0, 40)) console.error(`  ${line}`);
  if (missing.length > 40) console.error(`  … and ${missing.length - 40} more`);
  process.exit(1);
}

// Tree size: report it every build so the deploy log carries the real number.
let bytes = 0;
let files = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.isFile()) {
      bytes += fs.statSync(p).size;
      files += 1;
    }
  }
}
walk(outDir);
const mib = bytes / MIB;

console.log(
  `[assert-roster] roster ${roster.characters.length} characters: ` +
    `${local} local model(s) present, ${streamed} streamed from the CDN — none missing.`
);
console.log(
  `[assert-roster] export tree ${mib.toFixed(1)} MiB across ${files} files ` +
    `(upload-pages-artifact compresses it; see the deploy job for the artifact MB).`
);

if (mib >= CEILING_MIB) {
  console.error(
    `\n[assert-roster] REJECTED: ${mib.toFixed(1)} MiB is over GitHub's 1 GB published-site ceiling.\n` +
      "Pages will not publish this tree. Cut bytes from public/ (never a roster model).\n"
  );
  process.exit(1);
}
if (mib >= WARN_MIB) {
  console.warn(
    `[assert-roster] WARNING: ${mib.toFixed(1)} MiB — approaching the 1 GB published-site ceiling ` +
      "and the file-sync time that this repo has already lost deploys to."
  );
}
