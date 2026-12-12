const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/index.html', 'utf8');

test('sidebar follows the reference with four expanded navigation categories', () => {
  const navStart = html.indexOf('<nav class="wt-nav-groups"');
  const navEnd = html.indexOf('</nav>', navStart);
  assert.ok(navStart >= 0 && navEnd > navStart, 'main grouped navigation exists');
  const nav = html.slice(navStart, navEnd);
  assert.equal((nav.match(/<details class="wt-nav-group" open>/g) || []).length, 4);
  for (const label of ['Communication', 'Social', 'Communities', 'My Account', 'Messages', 'Calls', 'Voice Messages', 'Moments', 'Contacts', 'Groups', 'Channels', 'Community Spaces', 'Profile', 'Settings', 'Appearance']) {
    assert.ok(nav.includes(label), 'sidebar includes ' + label);
  }
  assert.ok(!nav.includes('Saved Accounts'), 'unused placeholder is removed');
});

test('dashboard matches the reference hierarchy without fabricated activity or counts', () => {
  const start = html.indexOf('<section class="wt-home-placeholder wt-dashboard-exact"');
  const end = html.indexOf('<section class="wt-online-people"', start);
  assert.ok(start >= 0 && end > start, 'dashboard and subsequent live-presence section exist');
  const dashboard = html.slice(start, end);
  assert.ok(dashboard.includes('Welcome back,') && dashboard.includes('wt-dashboard-user-name'));
  assert.equal((dashboard.match(/class="wt-dashboard-stat /g) || []).length, 4);
  assert.equal((dashboard.match(/class="wt-quick-/g) || []).length, 4);
  assert.ok(dashboard.includes('Recent Activity'));
  assert.ok(dashboard.includes('Platform Highlights'));
  assert.ok(dashboard.includes('Your recent conversations and community updates will appear here'));
  assert.ok(dashboard.includes('wt-dashboard-online-count'));
  assert.ok(html.includes('online.textContent.match(/\\d+/)'));
});

test('dashboard links preserve workspace destinations and footer branding', () => {
  for (const id of ['wt-communication-section', 'wt-social-section', 'wt-groups-section', 'wt-channels-section', 'wt-online-people', 'wt-account-section', 'profile-panel', 'personalization-panel', 'wt-notification-preferences']) {
    assert.ok(html.includes('id="' + id + '"'), 'target #' + id + ' exists');
  }
  assert.ok(html.includes('<footer id="footer-text">WALTAJJII™ · © 2026 · Oromia, Ethiopia</footer>'));
  assert.ok(html.includes('@media(max-width:900px)') && html.includes('wt-dashboard-stats'));
});
