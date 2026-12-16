// Resolve the two stash-pop conflicts by keeping BOTH sides.
// Ledger: keep the stashed (badge-111) ending, then re-append upstream's J-120 section.
// Smoke:  keep upstream's J-111 section, then the stashed J-119 character-111 section.
const fs = require('fs');

const RE =
  /<<<<<<< Updated upstream\r?\n([\s\S]*?)=======\r?\n([\s\S]*?)>>>>>>> Stashed changes\r?\n?/;

function resolve(file, combine) {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(RE);
  if (!m) throw new Error('no conflict block in ' + file);
  const upstream = m[1];
  const stashed = m[2];
  const out = src.replace(RE, combine(upstream, stashed));
  if (/^(<<<<<<<|=======|>>>>>>>)/m.test(out)) throw new Error('markers left in ' + file);
  fs.writeFileSync(file, out);
  console.log('resolved', file);
}

resolve('docs/OWNER_JOB_LEDGER.md', (upstream, stashed) => {
  const j120 = upstream.indexOf('### J-120 —');
  if (j120 < 0) throw new Error('J-120 section not found in upstream side');
  const j120Block = upstream.slice(j120);
  return stashed.trimEnd() + '\n\n' + j120Block;
});

resolve('docs/PHONE_SMOKE.md', (upstream, stashed) => {
  return upstream.trimEnd() + '\n\n' + stashed.trimEnd() + '\n';
});
