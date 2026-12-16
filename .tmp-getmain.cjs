const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
for (const f of ["apps/web/tests/audition-one-speaker.test.ts","apps/web/tests/voice-buttons.test.ts"]) {
  const buf = execFileSync("git", ["cat-file","-p","origin/main:"+f], { maxBuffer: 1<<28 });
  fs.writeFileSync("D:\\mainver__" + f.replace(/\//g,"__"), buf);
  console.log(f, buf.length);
}
