"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "public", "index.html"), "utf8");

test("Waltajjii Hub is exactly one expandable parent inside the existing sidebar navigation", () => {
  const navStart = html.indexOf('<nav class="wt-nav-groups"');
  assert.notEqual(navStart, -1, "existing sidebar navigation must remain present");
  const navEnd = html.indexOf("</nav>", navStart);
  assert.notEqual(navEnd, -1, "existing sidebar navigation must close");

  const parentMarker = '<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"';
  const parentMatches = html.match(/<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"/g) || [];
  assert.equal(parentMatches.length, 1, "there must be exactly one Waltajjii Hub parent");
  const parentStart = html.indexOf(parentMarker, navStart);
  assert.ok(parentStart > navStart && parentStart < navEnd, "Waltajjii Hub must be nested in the existing sidebar nav");
  assert.ok(html.indexOf('<div class="wt-sidebar-foot">', parentStart) > parentStart, "Hub must appear before the existing sidebar footer");
  assert.match(html.slice(parentStart, parentStart + 400), /<span>Waltajjii Hub<\/span>/);
  assert.match(html.slice(parentStart, parentStart + 400), /<summary[^>]*aria-label=/);
});

test("Waltajjii Hub matches the approved visual hierarchy and activates Business while keeping unimplemented children inactive", () => {
  const parentStart = html.indexOf('<details class="wt-nav-group wt-nav-feature-group wt-nav-hub-group"');
  const parentEnd = html.indexOf("</details>", parentStart);
  assert.ok(parentEnd > parentStart, "Hub parent must close");
  const hub = html.slice(parentStart, parentEnd);
  const children = hub.match(/<(?:div|a) class="wt-hub-child(?: wt-hub-child-link)?" role="listitem"/g) || [];
  assert.equal(children.length, 9, "Hub must show all nine child sub-icons");
  assert.equal((hub.match(/aria-disabled="true"/g) || []).length, 0, "all nine implemented destinations must be active");
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*data-wt-hub-stories="true"/, "Stories & Status must remain active");
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*data-wt-hub-communities="true"/, "Communities must be active after Phase 158");
  assert.match(hub, /<a class="wt-hub-child wt-hub-child-link"[^>]*data-wt-hub-marketplace="true"[^>]*href="#wt-marketplace-page"|<a class="wt-hub-child wt-hub-child-link"[^>]*href="#wt-marketplace-page"[^>]*data-wt-hub-marketplace="true"/, "Marketplace must link to its page after Phase 176");

  for (const label of [
    "Stories &amp; Status", "Communities", "Learning", "Business",
    "Marketplace", "Events", "AI &amp; Languages", "Services", "Opportunities"
  ]) assert.ok(hub.includes(label), "missing Hub child: " + label);

  assert.equal((hub.match(/class="wt-hub-child-icon"/g) || []).length, 9, "each child must have its own icon");
  assert.match(html, /\.wt-nav-hub-group \{ border-color:#087f78; background:#087f78; \}/, "Hub parent must use the approved green emphasis");
  assert.match(html, /\.wt-hub-child:nth-child\(1\) \.wt-hub-child-icon \{ background:#7650d8;/, "story icon must use purple");
  assert.match(html, /\.wt-hub-child:nth-child\(2\) \.wt-hub-child-icon \{ background:#168bd2;/, "communities icon must use blue");
  assert.match(html, /\.wt-hub-child:nth-child\(4\) \.wt-hub-child-icon \{ background:#e87924;/, "business icon must use orange");
  assert.match(html, /\.wt-hub-child:nth-child\(8\) \.wt-hub-child-icon \{ background:#d69a16;/, "services icon must use gold");
  assert.match(hub, /role="list" aria-label="Waltajjii Hub destinations"/);
  assert.match(hub, /aria-label="Open Stories &amp; Status"/);
  assert.match(hub, /aria-label="Open Communities"/);
  assert.match(hub, /href="#wt-learning-section"[^>]*aria-label="Open Learning"/);
  assert.equal((hub.match(/<a\s/g) || []).length, 9, "all nine implemented Hub destinations must be active links");
  assert.doesNotMatch(hub, /<small>/, "child rows should retain the approved single-line visual treatment");
});

test("existing navigation, dashboard landscape, and footer anchors remain present", () => {
  for (const label of ["Communication", "Social", "Communities", "Channels", "Muted alerts", "Smart notifications", "People online", "Quick Actions"]) {
    assert.ok(html.includes(">" + label + "</span>"), "existing navigation label changed or disappeared: " + label);
  }
  assert.match(html, /\.wt-dashboard-scenic\s*\{/, "approved scenic dashboard styling must remain");
  assert.ok(html.includes("/waltajjii-dashboard-landscape.svg"), "original dashboard landscape asset must remain referenced");
  assert.ok(html.includes("WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia"), "exact footer must remain unchanged");
  assert.ok(html.includes('aria-label="My Account"'), "existing My Account navigation must remain");
});
