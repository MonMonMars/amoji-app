const { execFileSync } = require("node:child_process");
const files = ["apps/web/lib/male-poke-voice.ts","apps/web/lib/voice.ts","apps/web/tests/male-poke-voice.test.ts","docs/OWNER_JOB_LEDGER.md","docs/PHONE_SMOKE.md","apps/web/lib/revision.ts"];
for (const f of files) {
  const buf = execFileSync("git", ["cat-file","-p", "dd19d310:"+f], { maxBuffer: 1<<28 });
  const s = buf.toString("utf8");
  const crlf = (s.match(/\r\n/g)||[]).length;
  const lone = (s.match(/\n/g)||[]).length;
  const bad = (s.match(/\uFFFD/g)||[]).length;
  const em = (s.match(/\u2014/g)||[]).length;
  const cjk = (s.match(/[\u4e00-\u9fff]/g)||[]).length;
  console.log(`${f} | LF=${lone} CRLF=${crlf} repl=${bad} emdash=${em} cjk=${cjk}`);
}
