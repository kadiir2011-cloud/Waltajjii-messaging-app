"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("public/phase231-smart-conversation-reading.js","utf8");
const css=fs.readFileSync("public/phase231-smart-conversation-reading.css","utf8");
const html=fs.readFileSync("public/index.html","utf8");
test("Phase 231 observes rendered message additions without inspecting or changing message data",()=>{
  for(const token of ['getElementById("messages")','new MutationObserver(records','record.addedNodes','node.matches(".message")','messages.addEventListener("scroll"'])assert.ok(js.includes(token),token);
  assert.equal(/\b(?:card|node)\.textContent\b|\b(?:fetch|XMLHttpRequest)\b|\blocalStorage\b/i.test(js),false);
});
test("Phase 231 preserves reading position and counts new messages while scrolled up",()=>{
  for(const token of ['const atBottom = () =>','pending += added','if (atBottom())','jump.hidden = pending === 0'])assert.ok(js.includes(token),token);
});
test("Phase 231 provides an accessible jump-to-latest control and respects reduced motion",()=>{
  for(const token of ['setAttribute("aria-live", "polite")','setAttribute("aria-label", "Jump to the latest messages")','jump.addEventListener("click", scrollLatest)','prefers-reduced-motion: reduce'])assert.ok(js.includes(token),token);
  assert.ok(css.includes('[hidden]{display:none!important}'));
  assert.ok(css.includes('body[data-wt-theme="dark"]'));
});
test("Phase 231 assets load after the core messaging client and retain responsive styles",()=>{
  const app=html.indexOf('<script src="/app.js" defer></script>');
  const phase=html.indexOf('<script src="/phase231-smart-conversation-reading.js?v=1" defer></script>');
  assert.ok(app>=0&&phase>app);
  assert.ok(html.includes('/phase231-smart-conversation-reading.css?v=1'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
});
