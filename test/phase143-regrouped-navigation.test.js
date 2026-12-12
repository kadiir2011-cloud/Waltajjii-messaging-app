const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/index.html', 'utf8');

test('sidebar follows the reference with four expanded navigation categories', () => {
  const nav = html.match(/<nav class="wt-nav-groups"[\\s\\S]*?<\\/nav>/)?.[0];
  assert.ok(nav, 'main grouped navigation exists');
  const groups = [...nav.matchAll(/<details class="wt-nav-group" open>/g)];
  assert.equal(groups.length, 4, 'all four expandable groups are expanded as in the reference');
  assert.deepEqual(
    [...nav.matchAll(/<summary>[\\s\\S]*?<span>(Communication|Social|Communities|My Account)<\\/span>[\\s\\S]*?<\\/summary>/g)].map(m => m[1]),
    ['Communication', 'Social', 'Communities', 'My Account']
  );
  for (const label of ['Messages', 'Calls', 'Voice Messages', 'Moments', 'Contacts', 'Groups', 'Channels', 'Community Spaces', 'Profile', 'Settings', 'Appearance']) {
    assert.match(nav, new RegExp('>[^<]*' + label + '<'), 'sidebar includes ' + label);
  }
  assert.doesNotMatch(nav, /Saved Accounts|Saved account details will appear here/);
});

test('dashboard matches the reference hierarchy without fabricated activity or counts', () => {
  const start = html.indexOf('<section class="wt-home-placeholder wt-dashboard-exact"');
  const end = html.indexOf('<section class="wt-online-people"', start);
  assert.ok(start >= 0 && end > start, 'dashboard and subsequent live-presence section exist');
  const dashboard = html.slice(start, end);
  assert.match(dashboard, /Welcome back,[\\s\\S]*wt-dashboard-user-name/);
  assert.equal((dashboard.match(/class="wt-dashboard-stat /g) || []).length, 4);
  assert.equal((dashboard.match(/class="wt-quick-/g) || []).length, 4);
  assert.match(dashboard, /Recent Activity/);
  assert.match(dashboard, /Platform Highlights/);
  assert.match(dashboard, /Your recent conversations and community updates will appear here/);
  assert.match(dashboard, /wt-dashboard-online-count/);
  assert.match(html, /online\.textContent\.match\\(\/\\\\d\+\//);
});

test('dashboard links preserve workspace destinations and footer branding', () => {
  for (const id of ['wt-communication-section', 'wt-social-section', 'wt-groups-section', 'wt-channels-section', 'wt-online-people', 'wt-account-section', 'profile-panel', 'personalization-panel', 'wt-notification-preferences']) {
    assert.match(html, new RegExp('id="' + id + '"'), 'target #' + id + ' exists');
  }
  assert.match(html, /<footer id="footer-text">WALTAJJII™ · © 2026 · Oromia, Ethiopia<\\/footer>/);
  assert.match(html, /@media\\(max-width:900px\\)[\\s\\S]*wt-dashboard-stats/);
});
