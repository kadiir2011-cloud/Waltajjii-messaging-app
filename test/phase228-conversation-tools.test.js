"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("public/phase228-conversation-tools.js","utf8");
const css=fs.readFileSync("public/phase228-conversation-tools.css","utf8");
const html=fs.readFileSync("public/index.html","utf8");
test("Phase 228 searches only messages already rendered in the active conversation",()=>{
  for(const token of ['getElementById("messages")','querySelectorAll(":scope > .message")','textContent || ""','toLocaleLowerCase()'])assert.ok(js.includes(token),token);
  assert.equal(js.includes("fetch(")||js.includes("XMLHttpRequest")||js.includes("localStorage.setItem")||js.includes("localStorage.removeItem"),false);
});
test("Phase 228 supports sent/received filters, clearing, Escape and latest-message navigation",()=>{
  for(const token of ['value="sent"','value="received"','value="all"','event.key === "Escape"','scrollTo({ top: messages.scrollHeight','wt-phase228-clear'])assert.ok(js.includes(token),token);
});
test("Phase 228 preserves message rendering and reapplies filters after conversation refresh",()=>{
  assert.ok(js.includes('new MutationObserver(apply).observe(messages'));
  assert.ok(js.includes('card.hidden = !show'));
  assert.ok(js.includes('document.documentElement.dataset[READY]'));
});
test("Phase 228 exposes accessible controls and responsive, dark-mode styling",()=>{
  for(const token of ['setAttribute("aria-label", "Find and filter messages in this conversation")','aria-live="polite"','aria-describedby="wt-phase228-count"'])assert.ok(js.includes(token),token);
  assert.ok(css.includes("@media(max-width:620px)"));
  assert.ok(css.includes('body[data-wt-theme="dark"]'));
});
test("Phase 228 assets are loaded after the existing messaging client",()=>{
  const app=html.indexOf('<script src="/app.js" defer></script>');
  const phase=html.indexOf('<script src="/phase228-conversation-tools.js?v=1" defer></script>');
  assert.ok(app>=0&&phase>app);
  assert.ok(html.includes('/phase228-conversation-tools.css?v=1'));
});
