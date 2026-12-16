const { spawn } = require('child_process');
const fs = require('fs');
const outPath = 'D:/AI app development/amoji-app/tmp-mic-diag-dev2.log';
const out = fs.createWriteStream(outPath, { flags: 'w' });
const log = (s) => out.write(`[${new Date().toISOString()}] ${s}\n`);
  const p = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--webpack', '--port', '3100'], {
  cwd: 'D:/AI app development/amoji-app/apps/web',
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
log('spawned pid ' + p.pid);
p.stdout.on('data', (d) => log('OUT ' + d.toString().trimEnd()));
p.stderr.on('data', (d) => log('ERR ' + d.toString().trimEnd()));
p.on('exit', (code, sig) => { log(`EXIT code=${code} sig=${sig}`); out.end(); });
p.on('error', (e) => log('SPAWN ERROR ' + e.message));
const hb = setInterval(() => log('heartbeat'), 5000);
setTimeout(() => { clearInterval(hb); log('still-running=' + (p.exitCode === null)); }, 240000);
