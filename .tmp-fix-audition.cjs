const { execSync } = require('node:child_process');
const fs = require('node:fs');
const orig = execSync('git cat-file -p ced1db3e:apps/web/tests/voice-rail-audition.test.ts', { encoding: 'buffer', maxBuffer: 1 << 24 }).toString('utf8');
// Import lines to add after the voice-rail import
const importAnchor = "import { selectAndAuditionVoice } from '../lib/voice-rail';\r\n";
if (!orig.includes(importAnchor)) throw new Error('anchor missing');
let out = orig.replace(importAnchor, importAnchor + [
  "import {",
  "  MALE_POKE_VOICE_OPTIONS,",
  "  malePokeVoiceChoiceId,",
  "} from '../lib/male-poke-voice';",
  "",
].join('\r\n'));
const tail = "  it('is not async \u2014 iOS would drop a play() deferred past the tap', () => {\r\n"
  + "    const result = selectAndAuditionVoice('kizuna', 'yue', 'edge:zh-HK-WanLungNeural');\r\n"
  + "    expect(result).toBeUndefined();\r\n"
  + "    expect(mocks.playVoiceGreeting).toHaveBeenCalled();\r\n"
  + "  });\r\n"
  + "});\r\n";
if (!out.endsWith(tail)) throw new Error('tail mismatch:\n' + JSON.stringify(out.slice(-400)));
const added = [
  "",
  "  it('auditions every J-125 male poke option through the same tap path', () => {",
  "    // J-125: \"please find me new ones and let me select\". Each option is a real",
  "    // male Edge speaker already on the voice rail; tapping it pins AND speaks in",
  "    // one gesture, so the owner can hear each and name a number.",
  "    for (const option of MALE_POKE_VOICE_OPTIONS) {",
  "      mocks.saveVoicePick.mockClear();",
  "      mocks.playVoiceGreeting.mockClear();",
  "      selectAndAuditionVoice('kizuna', option.locale, malePokeVoiceChoiceId(option));",
  "      expect(mocks.saveVoicePick).toHaveBeenCalledWith(option.locale, malePokeVoiceChoiceId(option));",
  "      expect(mocks.playVoiceGreeting).toHaveBeenCalledWith('kizuna', option.locale, malePokeVoiceChoiceId(option));",
  "    }",
  "  });",
  "});",
  "",
].join('\r\n');
out = out.slice(0, out.length - tail.length) + tail.slice(0, tail.length - '});\r\n'.length) + added;
fs.writeFileSync('.tmp-audition-new.ts', out, 'utf8');
const b = fs.readFileSync('.tmp-audition-new.ts');
let cr = 0, lf = 0;
for (const x of b) { if (x === 13) cr++; if (x === 10) lf++; }
console.log(`CR=${cr} LF=${lf} bytes=${b.length}`);
