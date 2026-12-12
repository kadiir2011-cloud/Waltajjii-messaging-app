"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
function harness() {
  const listeners = {}, values = new Map();
  const input = { value: "", addEventListener(name, fn) { listeners[name] = fn; } };
  const status = { textContent: "" };
  const sessionStorage = {
    get length() { return values.size; },
    getItem(k) { return values.has(k) ? values.get(k) : null; },
    setItem(k,v) { values.set(k,String(v)); },
    removeItem(k) { values.delete(k); },
    key(i) { return Array.from(values.keys())[i] || null; }
  };
  const context = { currentUsername: "alice", recipient: { value: "bob" } };
  const window = { WaltajjiiDraftContext: context };
  const document = { getElementById(id) { return id === "message-input" ? input : status; } };
  const source = fs.readFileSync(path.join(__dirname, "../public/phase135-message-drafts.js"), "utf8");
  vm.runInNewContext(source, { window, document, sessionStorage, encodeURIComponent, String });
  return { input, status, context, sessionStorage, drafts: window.WaltajjiiDrafts, listeners };
}
test("drafts are isolated by account and recipient", () => {
  const h=harness(); h.input.value="Bob draft"; h.listeners.input();
  assert.equal(h.sessionStorage.getItem("waltajjii:draft:v1:alice:bob"),"Bob draft");
  h.context.recipient.value="carol"; h.drafts.activate(); assert.equal(h.input.value,"");
  h.input.value="Carol draft"; h.listeners.input(); h.context.recipient.value="bob"; h.drafts.activate();
  assert.equal(h.input.value,"Bob draft");
});
test("restoration bounds content to the existing message limit", () => {
  const h=harness(); h.sessionStorage.setItem("waltajjii:draft:v1:alice:bob","x".repeat(2100));
  h.drafts.activate(); assert.equal(h.input.value.length,2000); assert.match(h.status.textContent,/restored/i);
});
test("successful send clears only the active draft", () => {
  const h=harness(); h.input.value="sent"; h.listeners.input(); h.drafts.clearActive();
  assert.equal(h.sessionStorage.getItem("waltajjii:draft:v1:alice:bob"),null);
});
test("logout clears only the signed-in account's drafts", () => {
  const h=harness(); h.sessionStorage.setItem("waltajjii:draft:v1:alice:bob","A");
  h.sessionStorage.setItem("waltajjii:draft:v1:alice:carol","B"); h.sessionStorage.setItem("waltajjii:draft:v1:dave:alice","C");
  h.drafts.clearAccount("alice"); assert.equal(h.sessionStorage.getItem("waltajjii:draft:v1:alice:bob"),null);
  assert.equal(h.sessionStorage.getItem("waltajjii:draft:v1:alice:carol"),null);
  assert.equal(h.sessionStorage.getItem("waltajjii:draft:v1:dave:alice"),"C");
});
test("draft enhancement is wired into direct messaging and is session-only", () => {
  const root=path.join(__dirname,".."), app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
  const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8"), script=fs.readFileSync(path.join(root,"public/phase135-message-drafts.js"),"utf8");
  assert.match(app,/WaltajjiiDrafts\?\.activate\(\)/); assert.match(app,/WaltajjiiDrafts\?\.clearActive\(\)/);
  assert.match(app,/WaltajjiiDrafts\?\.clearAccount\(currentUsername\)/); assert.match(html,/phase135-message-drafts\.js/);
  assert.match(html,/wt-draft-status/); assert.match(script,/sessionStorage/); assert.doesNotMatch(script,/localStorage|fetch\s*\(/);
});
