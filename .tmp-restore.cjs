const fs = require("node:fs");
const aside = "D:\\j128-aside\\";
for (const f of ["apps/web/lib/voice-capability.ts","apps/web/lib/tts-button-registry.ts","apps/web/lib/voice-rail.ts","apps/web/lib/voice-picks.ts","apps/web/lib/voice-synth-plan.ts","apps/web/components/VoicePicker.tsx","apps/web/components/TtsVoiceRow.tsx","apps/web/lib/prefs.ts"]) {
  fs.copyFileSync(aside + f.replace(/\//g,"__"), f);
}
fs.copyFileSync("D:\\j128-aside\\voice-library.ts.bak", "apps/web/lib/voice-library.ts");
fs.copyFileSync("D:\\audio-mine-final.ts", "apps/web/tests/audition-one-speaker.test.ts");
console.log("restored my work");
