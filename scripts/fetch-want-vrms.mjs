#!/usr/bin/env node
/**
 * Download same-origin want-list VRMs from the GitHub Release into
 * apps/web/public/models/want/ (Pages same-origin).
 *
 * Roster entries whose `modelUrl` is an absolute https:// URL stream from a
 * CORS-enabled CDN at runtime — they are deliberately NOT downloaded. This is
 * what keeps the 1 GB GitHub Pages site under its published-size ceiling: only
 * release-hosted (relative `want/<file>.vrm`) entries cost Pages bytes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRemoteModelUrl, releaseAssetUrl } from './lib/model-source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rosterPath = path.join(root, 'apps/web/lib/want-roster.json');
const outDir = path.join(root, 'apps/web/public/models/want');

const roster = JSON.parse(fs.readFileSync(rosterPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  if (buf.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`not a glTF/VRM file: ${dest}`);
  }
}

let ok = 0;
let skipped = 0;
const local = [];

for (const c of roster.characters) {
  if (isRemoteModelUrl(c.modelUrl)) {
    // CDN-hosted: the app fetches it from c.modelUrl directly.
    skipped++;
    continue;
  }
  local.push(c);
}

for (const c of local) {
  const dest = path.join(outDir, c.modelFile);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
    ok++;
    continue;
  }
  process.stdout.write(`fetch ${c.id}… `);
  await download(releaseAssetUrl(roster.releaseTag, c.modelFile), dest);
  console.log('ok');
  ok++;
}

console.log(
  `want VRMs ready: ${ok}/${local.length} local, ${skipped} streamed from CDN (not downloaded)`
);
