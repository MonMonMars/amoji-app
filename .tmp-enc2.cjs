const { execFileSync } = require("node:child_process");
for (const rev of ["ced1db3e","dd19d310"]) {
  const buf = execFileSync("git", ["cat-file","-p", rev+":apps/web/lib/revision.ts"], { maxBuffer: 1<<28 });
  const s = buf.toString("utf8");
  console.log(`${rev} CRLF=${(s.match(/\r\n/g)||[]).length} LF=${(s.match(/\n/g)||[]).length}`);
}
