"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync("public/index.html","utf8");
test("footer derives its copyright year from the browser clock",()=>{
  assert.match(html,/<footer id="footer-text">WALTAJJII™ · © <span id="footer-year"><\/span> · Oromia, Ethiopia<\/footer>/);
  assert.match(html,/new Date\(\)\.getFullYear\(\)/);
  assert.match(html,/footer\.textContent = `WALTAJJII™ · © \$\{year\} · Oromia, Ethiopia`/);
  assert.doesNotMatch(html,/<footer id="footer-text">[^<]*© 2026/);
});
