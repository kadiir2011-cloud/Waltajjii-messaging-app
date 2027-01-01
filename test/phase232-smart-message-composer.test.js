"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const js=fs.readFileSync("public/phase232-smart-message-composer.js","utf8");
const css=fs.readFileSync("public/phase232-smart-message-composer.css","utf8");
const html=fs.readFileSync("public/index.html","utf8");
test("Phase 232 enhances only the existing direct-message composer",()=>{
  for(const token of ['getElementById("message-input")','getElementById("message-form")','input.form !== form','input.maxLength'])assert.ok(js.includes(token),token);
  assert.ok(!/addEventListener\(["']submit|\.submit\s*\(/.test(js),"message submission must remain owned by the existing app");
});
test("Phase 232 displays a bounded live character meter using Unicode code points",()=>{
  for(const token of ['Array.from(input.value).length','Math.min(100','remaining === 0','remaining <='])assert.ok(js.includes(token),token);
  for(const state of ['normal','warning','limit'])assert.ok(css.includes('data-state="'+state+'"')||js.includes('"'+state+'"'),state);
});
test("Phase 232 keeps Phase 135 draft recovery and existing send markup intact",()=>{
  assert.ok(html.includes('id="message-input" maxlength="2000"'));
  assert.ok(html.includes('id="wt-draft-status"'));
  assert.ok(html.includes('id="message-form"'));
  assert.ok(html.includes('/phase135-message-drafts.js'));
  assert.ok(!js.includes("localStorage"),"Phase 135 remains the only draft persistence owner");
});
test("Phase 232 assets load after the core messaging client and support theme and motion preferences",()=>{
  const app=html.indexOf('<script src="/app.js" defer></script>');
  const phase=html.indexOf('<script src="/phase232-smart-message-composer.js?v=1" defer></script>');
  assert.ok(app>=0&&phase>app);
  assert.ok(html.includes('/phase232-smart-message-composer.css?v=1'));
  assert.ok(css.includes('body[data-wt-theme="dark"]'));
  assert.ok(css.includes('prefers-reduced-motion:reduce'));
});
