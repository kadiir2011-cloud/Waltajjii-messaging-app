const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('public/index.html', 'utf8');
const app = fs.readFileSync('public/app.js', 'utf8');

test('logged-in sidebar presents one account identity and three collapsed feature groups', () => {
  const navStart = html.indexOf('<nav class="wt-nav-groups"');
  const navEnd = html.indexOf('</nav>', navStart);
  assert.ok(navStart >= 0 && navEnd > navStart, 'main grouped navigation exists');
  const nav = html.slice(navStart, navEnd);
  assert.equal((nav.match(/<details class="wt-nav-group"/g) || []).length, 3);
  assert.equal((nav.match(/<details class="wt-nav-group" open>/g) || []).length, 0);
  for (const label of ['Communication', 'Social', 'Communities', 'Messages', 'Calls', 'Voice Messages', 'Moments', 'Contacts', 'Groups', 'Channels', 'Community Spaces']) {
    assert.ok(nav.includes(label), 'sidebar includes ' + label);
  }
  assert.ok(!nav.includes('My Account'), 'account is not duplicated as a feature group');
  assert.ok(!nav.includes('Profile') && !nav.includes('Settings') && !nav.includes('Appearance'));
  const account = html.slice(html.indexOf('<div class="wt-account-summary"'), html.indexOf('</div>', html.indexOf('<div class="wt-account-summary"')));
  assert.ok(account.includes('My Account') && account.includes('wt-sidebar-username'));
  assert.ok(account.includes('wt-sidebar-avatar'));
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

test('mobile dashboard provides five working primary destinations', () => {
  const start = html.indexOf('<nav class="wt-mobile-bottom-nav"');
  const end = html.indexOf('</nav>', start);
  assert.ok(start >= 0 && end > start, 'mobile bottom navigation exists');
  const nav = html.slice(start, end);
  for (const [label, target] of [
    ['Home', 'wt-home-placeholder'],
    ['Chats', 'wt-communication-section'],
    ['Groups', 'wt-groups-section'],
    ['Social', 'wt-social-section'],
    ['Account', 'profile-panel']
  ]) {
    assert.ok(nav.includes('>' + label + '</a>'), 'mobile destination ' + label + ' exists');
    assert.ok(nav.includes('href="#' + target + '"'), 'mobile destination ' + label + ' targets #' + target);
  }
  assert.ok(app.includes('.wt-mobile-bottom-nav a[href^="#"]'), 'mobile links use shared workspace navigation');
  assert.ok(app.includes('const isHome = target === home;'), 'Home restores the dashboard rather than hiding it');
  assert.ok(app.includes('event.key === "Escape"'), 'Escape closes the mobile navigation drawer');
});

test('mobile layout is responsive, accessible, and leaves first-login and footer intact', () => {
  assert.ok(html.includes('Phase 145: mobile-first logged-in dashboard navigation and workspace'));
  assert.ok(html.includes('position:fixed; z-index:100; right:0; bottom:0; left:0;'));
  assert.ok(html.includes('grid-template-columns:repeat(5,minmax(0,1fr))'));
  assert.ok(html.includes('env(safe-area-inset-bottom)'));
  assert.ok(html.includes('prefers-reduced-motion:reduce'));
  assert.ok(html.includes('aria-label="Primary mobile navigation"'));
  assert.ok(html.includes('<section class="panel" id="auth-panel">'));
  assert.ok(html.includes('<footer id="footer-text">WALTAJJII™ · © <span id=\"footer-year\">2027</span> · Oromia, Ethiopia</footer>'));
});

test('dashboard links preserve existing workspace destinations', () => {
  for (const id of ['wt-communication-section', 'wt-social-section', 'wt-groups-section', 'wt-channels-section', 'wt-online-people', 'wt-account-section', 'profile-panel', 'personalization-panel', 'wt-notification-preferences']) {
    assert.ok(html.includes('id="' + id + '"'), 'target #' + id + ' exists');
  }
});
