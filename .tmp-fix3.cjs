const { execSync } = require('node:child_process');
const fs = require('node:fs');
const orig = execSync('git cat-file -p ced1db3e:apps/web/tests/voice-rail-audition.test.ts', { maxBuffer: 1 << 24, encoding: 'utf8' });
const anchor = "import { selectAndAuditionVoice } from '../lib/voice-rail';\n";
if (!orig.includes(anchor)) { console.error('no anchor'); process.exit(1); }
let out = orig.replace(anchor, anchor + "import {\n  MALE_POKE_VOICE_OPTIONS,\n  malePokeVoiceChoiceId,\n} from '../lib/male-poke-voice';\n\n");
const close = "  });\n});\n";
if (!out.endsWith(close)) { console.error('bad tail'); process.exit(1); }
const added = "\n  it('auditions every J-125 male poke option through the same tap path', () => {\n"
  + "    // J-125: \"please find me new ones and let me select\". Each option is a real\n"
  + "    // male Edge speaker already on the voice rail; tapping it pins AND speaks in\n"
  + "    // one gesture, so the owner can hear each and name a number.\n"
  + "    for (const option of MALE_POKE_VOICE_OPTIONS) {\n"
  + "      mocks.saveVoicePick.mockClear();\n"
  + "      mocks.playVoiceGreeting.mockClear();\n"
  + "      selectAndAuditionVoice('kizuna', option.locale, malePokeVoiceChoiceId(option));\n"
  + "      expect(mocks.saveVoicePick).toHaveBeenCalledWith(option.locale, malePokeVoiceChoiceId(option));\n"
  + "      expect(mocks.playVoiceGreeting).toHaveBeenCalledWith('kizuna', option.locale, malePokeVoiceChoiceId(option));\n"
  + "    }\n  });\n});\n";
out = out.slice(0, out.length - close.length) + "  });\n" + added;
fs.writeFileSync('.tmp-audition-new.ts', out, 'utf8');
console.log('built ok, bytes', out.length, 'has CR:', out.includes('\r'));
