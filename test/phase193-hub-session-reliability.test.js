"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const business = fs.readFileSync(path.join(root, "public/phase160-business-hub.js"), "utf8");
const hub = fs.readFileSync(path.join(root, "public/phase178-hub-posts.js"), "utf8");

test("Business Hub uses the shared authenticated API and retries on navigation", () => {
  assert.match(business, /window\.WaltajjiiApi\(url, options\)/);
  assert.match(business, /a\[href="#wt-business-hub"\]/);
  assert.match(business, /if \(accessToken \|\| typeof window\.WaltajjiiApi === "function"\) loadDirectory\(\)/);
  assert.doesNotMatch(business, /if \(!accessToken \|\| controller\.signal\.aborted\) return/);
});

test("Events, Services and Opportunities recover session state before publishing", () => {
  assert.match(hub, /window\.WaltajjiiApi\(url,options\)/);
  assert.match(hub, /async function updateAdminTab\(\).*return true;.*return false;/);
  assert.match(hub, /mode==="publish"&&!await updateAdminTab\(\)/);
  assert.match(hub, /updateAdminTab\(\);\s*root\.querySelectorAll/);
});
