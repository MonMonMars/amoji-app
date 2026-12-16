const fs = require('node:fs');
let orig = fs.readFileSync('.tmp-audition-orig.ts', 'utf8');
// PowerShell `>` may have added a BOM / re-encoded; normalise to the file's own CRLF.
orig = orig.replace(/^\uFEFF/, '');
if (!orig.includes('\r\n')) orig = orig.replace(/\r?\n/g, '\r\n');
const importAnchor = "import { selectAndAuditionVoice } from '../lib/voice-rail';\r\n";
if (!orig.includes(importAnchor)) {
  console.error('anchor missing; head=', JSON.stringify(orig.slice(900, 1400)));
  process.exit(1);
}
console.log('anchor OK, length', orig.length);
