const fs = require("node:fs");
fs.writeFileSync("apps/web/public/revision.txt", "r2026-12-13.464\n");
const sw = "apps/web/public/sw.js";
let t = fs.readFileSync(sw, "utf8");
if (!t.includes("amoji-r2026-12-13.463")) throw new Error("unexpected CACHE line");
t = t.replace("var CACHE = 'amoji-r2026-12-13.463';", "var CACHE = 'amoji-r2026-12-13.464';");
fs.writeFileSync(sw, t);
console.log("stamped");
