import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const p = 'apps/web/public/models/ASSET_MANIFEST.md';
let s = fs.readFileSync(p, 'utf8');
const r = require('./apps/web/lib/want-roster.json');
const news = r.characters.filter((c) => /^https:\/\//.test(c.modelUrl));
const active = r.characters.filter((c) => !c.retired).length;

for (const before of ['(**43 characters**)', '**43 characters**', 'WANT list (43 characters)']) {
  if (!s.includes(before)) throw new Error(`anchor missing: ${before}`);
}
s = s.replace('(**43 characters**)', `(**${active} characters**)`);
s = s.replace('**43 characters**', `**${active} characters**`);
s = s.replace('WANT list (43 characters)', `WANT list (${active} characters)`);

const rows = news.map((c) => `| ${c.id} | ${c.gender} | \`${c.modelUrl}\` |`).join('\n');
const anchor = 'Base URL for every row:';
const i = s.indexOf(anchor);
if (i < 0) throw new Error('base anchor missing');
s = s.slice(0, i) + rows + '\n\n' + s.slice(i);

const note = `### CDN-hosted cast (added 2026-12-05)

The ${news.length} owner-selected female characters above stream from
\`https://amoji-cast-cdn.monmonmars.workers.dev\` (Cloudflare Workers static
assets) instead of this release. That worker sends \`Access-Control-Allow-Origin: *\`,
which GitHub release downloads do not — three.js GLTFLoader needs it for a
cross-origin fetch. Only the relative \`want/<id>.vrm\` rows are downloaded into
Pages; \`scripts/fetch-want-vrms.mjs\` skips every absolute \`modelUrl\`.
Portraits are the same \`<id>.png\` under \`/img/\`.

`;
s = s.replace('Base URL for every row:', note + 'Base URL for the release-hosted rows above:');
s = s.replace(
  '(matching PNG portraits at the same path with `.png`).',
  '(matching PNG portraits at the same path with `.png`).\n\nNew CDN rows use `https://amoji-cast-cdn.monmonmars.workers.dev/vrm/<id>.vrm` and `/img/<id>.png`.'
);
s = s.replace(
  'Pages downloads each roster `modelUrl` at build time.',
  'Pages downloads each relative roster `modelUrl` at build time; absolute CDN URLs stream at runtime.'
);

fs.writeFileSync(p, s);
console.log('rows inserted', news.length, 'active', active);
