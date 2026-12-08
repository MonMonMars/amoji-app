#!/usr/bin/env node
// Regenerates docs/RAIL_NUMBERS.md from the shipped code.
//
// Owner 2026-12-08 03:10: "Keep them but show all the buttons outside on the
// chat room. And show them with number. So I can select which one to stay."
// He prunes by number, so the printed inventory must never drift from the app.
//
// It is NOT hand-written. This script flips `RAIL_NUMBERS_WRITE=1` and runs the
// guard test, which writes the file from `renderRailNumbersDoc()`
// (apps/web/lib/rail-numbering.ts). The same test, without that variable,
// compares the file byte-for-byte, so a stale table fails CI.
//
//   node scripts/gen-rail-numbers.mjs
//
// The TypeScript modules cannot be imported from plain node (extensionless ESM
// imports), so vitest — the repo's existing TS runtime — is the executor. That
// keeps ONE implementation of the table instead of a JS copy that drifts.

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'apps', 'web');

const result = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['vitest', 'run', 'tests/rail-numbers-doc.test.ts', '--reporter=dot'],
  {
    cwd: web,
    stdio: 'inherit',
    env: { ...process.env, RAIL_NUMBERS_WRITE: '1' },
    shell: process.platform === 'win32',
  },
);

if (result.status !== 0) {
  console.error('[gen-rail-numbers] failed — the doc was not written');
  process.exit(result.status ?? 1);
}
console.log('[gen-rail-numbers] wrote docs/RAIL_NUMBERS.md');
