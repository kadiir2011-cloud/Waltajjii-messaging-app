"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "public", "app.js"), "utf8");
const moments = fs.readFileSync(path.join(__dirname, "..", "src", "routes", "moments.js"), "utf8");

test("Phase 157 keeps Stories & Status active in the existing Waltajjii Hub", () => {
  const start = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const end = html.indexOf("</details>", start);
  assert.ok(start >= 0 && end > start);
  const hub = html.slice(start, end);
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*href="#social-moments"[^>]*data-wt-hub-stories="true"/);
  assert.match(hub, /aria-label="Open Stories &amp; Status"/);
  assert.match(hub, /data-wt-hub-communities="true"/, "Phase 158 Communities link must coexist with Stories");
  assert.match(hub, /data-wt-hub-marketplace="true"/, "Phase 176 Marketplace link must coexist with existing destinations");
  assert.equal((hub.match(/class="wt-hub-child wt-hub-child-link"/g) || []).length, 9, "all nine implemented Hub destinations remain active");
  assert.equal((hub.match(/aria-disabled="true"/g) || []).length, 0, "all implemented Hub destinations remain active");
  assert.match(html, /id="social-moments-tab">Stories &amp; Status</);
  assert.ok(html.includes("<h3>Stories &amp; Status</h3>"));
});

test("Stories navigation opens the existing authenticated story experience", () => {
  assert.ok(app.includes('if (link.dataset.wtHubStories === "true")'));
  assert.ok(app.includes('document.getElementById("social-moments-tab")'));
  assert.ok(app.includes('document.getElementById("social-moments")?.scrollIntoView'));
  assert.ok(app.includes("async function loadMoments()"));
  assert.ok(app.includes('api("/api/moments")'));
});

test("Stories retain 24-hour expiry, audience privacy and media limits", () => {
  assert.ok(moments.includes("function authenticate(req, res, next)"));
  assert.ok(moments.includes("expires_at"));
  assert.ok(moments.includes('["everyone", "followers"]'));
  assert.ok(moments.includes("MAX_MEDIA_SIZE = 10 * 1024 * 1024"));
  assert.ok(moments.includes('moment.audience === "followers"'));
  assert.ok(moments.includes("WHERE id = ? AND user_id = ?"));
});

test("Phase 157 preserves the dashboard landscape, footer and account navigation", () => {
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"));
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"));
  assert.ok(html.includes('aria-label="My Account"'));
});
