const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const libFiles = ["apps/web/lib/voice-capability.ts","apps/web/lib/tts-button-registry.ts","apps/web/lib/voice-rail.ts","apps/web/lib/voice-picks.ts","apps/web/lib/voice-synth-plan.ts","apps/web/components/VoicePicker.tsx","apps/web/components/TtsVoiceRow.tsx","apps/web/lib/prefs.ts"];
for (const f of libFiles) {
  fs.writeFileSync(f, execFileSync("git", ["cat-file","-p","origin/main:"+f], { maxBuffer: 1<<28 }));
}
// main has no voice-library.ts
fs.renameSync("apps/web/lib/voice-library.ts", "D:\\j128-aside\\voice-library.ts.bak");
// baseline test files
for (const f of ["apps/web/tests/audition-one-speaker.test.ts","apps/web/tests/voice-buttons.test.ts"]) {
  fs.writeFileSync(f, execFileSync("git", ["cat-file","-p","origin/main:"+f], { maxBuffer: 1<<28 }));
}
console.log("baseline staged on disk");
