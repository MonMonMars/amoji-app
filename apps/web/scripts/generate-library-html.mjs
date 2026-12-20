#!/usr/bin/env node
// Regenerates public/library.html from the real TypeScript libraries.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(web, '../..');
const script = path.join(web, 'scripts', 'generate-library-html.ts');
const tsconfig = path.join(web, 'tsconfig.json');

function run(cmd, args) {
  return spawnSync(cmd, args, { cwd: web, encoding: 'utf8', stdio: 'inherit', shell: process.platform === 'win32' });
}

const localTsx = [
  path.join(web, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  path.join(repo, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
].find((p) => fs.existsSync(p));

const result = localTsx
  ? run(process.execPath, [localTsx, '--tsconfig', tsconfig, script])
  : run('npx', ['--yes', 'tsx', '--tsconfig', tsconfig, script]);

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
