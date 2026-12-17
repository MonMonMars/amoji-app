/**
 * Build apps/web/lib/s2t-chars.generated.ts from OpenCC scripts/opencc-STCharacters.txt.
 * Source license: Apache-2.0 (OpenCC).
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'scripts/opencc-STCharacters.txt');
const dest = path.join(root, 'apps/web/lib/s2t-chars.generated.ts');

const lines = fs.readFileSync(src, 'utf8').split(/\r?\n/);
const map = {};
for (const line of lines) {
  if (!line || line.startsWith('#')) continue;
  const [simp, ...rest] = line.split('\t');
  if (!simp || rest.length === 0) continue;
  const trad = rest.join('\t').trim().split(/\s+/)[0];
  if (trad && simp !== trad) map[simp] = trad;
}
const keys = Object.keys(map).sort();
let body = 'export const S2T_CHARS: Readonly<Record<string, string>> = Object.freeze({\n';
for (const k of keys) {
  body += `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])},\n`;
}
body += '});\n';

const header = `/**
 * Simplified → Traditional character map.
 * Source: OpenCC scripts/opencc-STCharacters.txt (Apache-2.0).
 * Generated for J-164 — Whisper \`zh\` returns Simplified; owner selected Traditional.
 * Do not edit by hand — run \`node scripts/gen-s2t-chars.mjs\`.
 */
`;

fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, header + body);
console.log(`wrote ${dest} (${keys.length} pairs, ${fs.statSync(dest).size} bytes)`);
