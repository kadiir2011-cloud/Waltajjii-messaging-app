const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/index.html', 'utf8');

test('logged-in navigation is organized into four expandable categories', () => {
  const nav = html.match(/<nav class="wt-nav-groups"[\s\S]*?<\/nav>/)?.[0];
  assert.ok(nav, 'main grouped navigation exists');
  const groups = [...nav.matchAll(/<details class="wt-nav-group">/g)];
  assert.equal(groups.length, 4, 'only four top-level categories are shown');
  assert.deepEqual(
    [...nav.matchAll(/<summary>[\s\S]*?<span>(Communication|Social|Communities|My account)<\/span>[\s\S]*?<\/summary>/g)].map(m => m[1]),
    ['Communication', 'Social', 'Communities', 'My account']
  );
  assert.doesNotMatch(nav, /<details[^>]*\sopen(?:\s|>)/i, 'categories start collapsed');
  assert.doesNotMatch(nav, /Saved Accounts|Saved account details will appear here/, 'unavailable placeholder is not shown');
});

test('dashboard presents four compact category cards rather than individual feature tiles', () => {
  const dashboard = html.match(/<section class="wt-home-placeholder"[\s\S]*?<\/section>\s*<div class="row">/)?.[0];
  assert.ok(dashboard, 'dashboard section exists');
  assert.equal((dashboard.match(/wt-dashboard-category wt-home-action/g) || []).length, 4);
  assert.match(dashboard, /Communication[\s\S]*Social[\s\S]*Communities[\s\S]*My account/);
  assert.match(dashboard, /wt-dashboard-quick-links/);
  assert.doesNotMatch(dashboard, /Messages & calls|Social space|Your profile<\/strong>/);
});

test('navigation keeps existing workspace anchors and branded footer', () => {
  for (const id of ['wt-communication-section', 'wt-social-section', 'wt-groups-section', 'wt-account-section', 'profile-panel', 'personalization-panel', 'wt-notification-preferences']) {
    assert.match(html, new RegExp('id="' + id + '"'), 'target #' + id + ' exists');
  }
  assert.match(html, /<footer id="footer-text">WALTAJJII™ · © 2026 · Oromia, Ethiopia<\/footer>/);
});
