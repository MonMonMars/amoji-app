const { execSync } = require('node:child_process');
const fs = require('node:fs');
const orig = execSync('git cat-file -p ced1db3e:apps/web/tests/voice-rail-audition.test.ts', { maxBuffer: 1 << 24 }).toString('utf8');
const importAnchor = "import { selectAndAuditionVoice } from '../lib/voice-rail';\r\n";
if (!orig.includes(importAnchor)) { console.error('anchor missing', JSON.stringify(orig.slice(900, 1200))); process.exit(1); }
let out = orig.replace(importAnchor, importAnchor + "import {\r\n  MALE_POKE_VOICE_OPTIONS,\r\n  malePokeVoiceChoiceId,\r\n} from '../lib/male-poke-voice';\r\n\r\n");
const close = "  });\r\n});\r\n";
if (!out.endsWith(close)) { console.error('tail mismatch', JSON.stringify(out.slice(-120))); process.exit(1); }
const added = "\r\n  it('auditions every J-125 male poke option through the same tap path', () => {\r\n"
  + "    // J-125: \"please find me new ones and let me select\". Each option is a real\r\n"
  + "    // male Edge speaker already on the voice rail; tapping it pins AND speaks in\r\n"
  + "    // one gesture, so the owner can hear each and name a number.\r\n"
  + "    for (const option of MALE_POKE_VOICE_OPTIONS) {\r\n"
  + "      mocks.saveVoicePick.mockClear();\r\n"
  + "      mocks.playVoiceGreeting.mockClear();\r\n"
  + "      selectAndAuditionVoice('kizuna', option.locale, malePokeVoiceChoiceId(option));\r\n"
  + "      expect(mocks.saveVoicePick).toHaveBeenCalledWith(option.locale, malePokeVoiceChoiceId(option));\r\n"
  + "      expect(mocks.playVoiceGreeting).toHaveBeenCalledWith('kizuna', option.locale, malePokeVoiceChoiceId(option));\r\n"
  + "    }\r\n  });\r\n});\r\n";
out = out.slice(0, out.length - close.length) + "  });\r\n" + added;
fs.writeFileSync('.tmp-audition-new.ts', out, 'utf8');
const b = fs.readFileSync('.tmp-audition-new.ts');
let cr = 0, lf = 0; for (const x of b) { if (x === 13) cr++; if (x === 10) lf++; }
console.log(`CR=${cr} LF=${lf} bytes=${b.length} lines=${lf}`);
