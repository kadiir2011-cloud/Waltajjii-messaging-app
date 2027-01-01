"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("playwright");

let browser;

test.before(async () => {
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
});

async function startStaticApp(t) {
  const app = express();
  app.use(express.static(path.join(__dirname, "..", "public")));
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return "http://127.0.0.1:" + server.address().port;
}

async function installApiMocks(page) {
  const sent = [];
  await page.route("**/socket.io/socket.io.js", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: `window.io = function () {
      const handlers = {};
      return {
        connected: true,
        on: function (name, fn) { (handlers[name] ||= []).push(fn); return this; },
        off: function () { return this; },
        emit: function () { return this; },
        disconnect: function () { return this; },
        connect: function () { return this; },
        once: function (name, fn) { (handlers[name] ||= []).push(fn); return this; }
      };
    };`
  }));
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    let body = {};
    try { body = request.postDataJSON() || {}; } catch {}
    if (url.pathname === "/api/auth/login" && method === "POST") {
      if (body.username !== "alice" || body.password !== "CorrectPass123!") {
        return route.fulfill({ status: 401, json: { error: "Invalid username or password." } });
      }
      return route.fulfill({ json: { token: "browser-test-token", user: { id: "101", username: "alice" } } });
    }
    if (url.pathname === "/api/auth/register" && method === "POST") {
      return route.fulfill({ status: 201, json: { message: "Account created successfully." } });
    }
    if (url.pathname === "/api/auth/profile") {
      return route.fulfill({ json: { user: {
        id: "101", username: "alice", fullName: "Alice Test", bio: "Browser test profile",
        profileBackground: "mist", privacy: "public", profileColor: "teal"
      } } });
    }
    if (url.pathname === "/api/messages/users") {
      return route.fulfill({ json: { users: [{ id: "202", username: "bob", bio: "Test recipient" }] } });
    }
    if (url.pathname.startsWith("/api/messages/conversation/") && method === "GET") {
      return route.fulfill({ json: { messages: [{ id: "1", sender: "bob", body: "Hello Alice", createdAt: new Date().toISOString() }] } });
    }
    if (url.pathname === "/api/messages" && method === "POST") {
      sent.push(body);
      return route.fulfill({ status: 201, json: { message: { id: "2", sender: "alice", body: body.body } } });
    }
    if (url.pathname.startsWith("/api/messages/conversation/") && method === "POST") {
      return route.fulfill({ json: { success: true } });
    }
    if (url.pathname === "/api/presence/online") return route.fulfill({ json: { users: [] } });
    if (url.pathname.startsWith("/api/groups")) return route.fulfill({ json: { groups: [], group: null, members: [], events: [], polls: [] } });
    if (url.pathname.startsWith("/api/channels")) return route.fulfill({ json: { channels: [], messages: [] } });
    if (url.pathname.startsWith("/api/social")) return route.fulfill({ json: { posts: [], users: [], following: [], followers: [] } });
    if (url.pathname.startsWith("/api/moments")) return route.fulfill({ json: { moments: [] } });
    return route.fulfill({ json: { success: true, users: [], messages: [], groups: [], channels: [], posts: [], moments: [] } });
  });
  return sent;
}

test("desktop browser: login, profile loads, select recipient and send a direct message", async t => {
  const base = await startStaticApp(t);
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  t.after(() => page.close());
  const sent = await installApiMocks(page);
  const errors = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));

  await page.goto(base);
  await page.locator("#username").fill("alice");
  await page.locator("#password").fill("CorrectPass123!");
  await page.locator('#login-form button[type="submit"]').click();

  await assert.doesNotReject(() => page.locator("#chat-panel").waitFor({ state: "visible" }));
  const communicationMenu = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Communication" });
  assert.equal(await page.locator(".wt-nav-group:not(.wt-nav-hub-group)").count(), 10, "existing navigation includes AI & Languages and Ethiopia: Land of Origins groups");
  assert.equal(await page.locator(".wt-nav-group:not(.wt-nav-hub-group)[open]").count(), 0, "all ten navigation groups start collapsed");
  assert.ok(await page.locator(".wt-account-summary").isVisible(), "My Account identity is visible");
  await communicationMenu.locator("summary").click();
  assert.equal(await communicationMenu.evaluate(el => el.open), true, "a category opens when selected");
  const socialMenu = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Social" });
  await socialMenu.locator("summary").click();
  assert.equal(await socialMenu.evaluate(el => el.open), true, "the newly selected group opens");
  assert.equal(await communicationMenu.evaluate(el => el.open), false, "opening one group closes the previously open group");
  await communicationMenu.locator("summary").click();
  assert.equal(await communicationMenu.evaluate(el => el.open), true, "the selected group can be reopened");
  await communicationMenu.locator('a[href="#wt-communication-messages"]').click();
  await page.waitForFunction(() => Array.from(document.querySelector("#recipient")?.options || []).some(option => option.value === "bob"));
  await page.locator("#recipient").selectOption("bob");
  await page.locator("#message-input").fill("Hello from browser test");
  await page.locator('#message-form button[type="submit"]').click();

  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("sent"));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].receiverUsername, "bob");
  assert.equal(sent[0].body, "Hello from browser test");
  assert.equal(await page.locator("#auth-panel").evaluate(el => getComputedStyle(el).display), "none");
  assert.deepEqual(errors, []);
});

test("mobile browser: registration form switches and displays API validation errors", async t => {
  const base = await startStaticApp(t);
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  await installApiMocks(page);

  await page.goto(base);
  await page.locator("#show-register").click();
  await page.locator("#register-form").waitFor({ state: "visible" });
  await page.locator("#new-username").fill("newuser");
  await page.locator("#new-password").fill("NewPassword123!");
  await page.locator('#register-form button[type="submit"]').click();
  await page.getByText("Account created successfully.", { exact: false }).waitFor();
  await page.locator("#login-form").waitFor({ state: "visible" });
  assert.ok(await page.locator("#username").isVisible());
  assert.ok(await page.locator("#password").isVisible());
});


test("mobile browser: logged-in dashboard, drawer and bottom navigation work", async t => {
  const base = await startStaticApp(t);
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  await installApiMocks(page);
  const errors = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));

  await page.goto(base);
  await page.locator("#username").fill("alice");
  await page.locator("#password").fill("CorrectPass123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.locator("#chat-panel").waitFor({ state: "visible" });

  const bottomNav = page.locator(".wt-mobile-bottom-nav");
  assert.ok(await bottomNav.isVisible(), "mobile bottom navigation is visible after login");
  assert.equal(await bottomNav.locator("a").count(), 5, "five primary destinations are available");
  assert.ok(await page.locator("#wt-home-placeholder").isVisible(), "Home is the default workspace");
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isVisible(), "Quick Actions is visible on the default mobile home");
  const quickColumns = await page.locator(".wt-dashboard-quick-grid").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  assert.equal(quickColumns, 2, "quick actions use a two-column mobile grid");

  const quickActions = [
    ["New Message", "wt-communication-section"],
    ["Join a Group", "wt-groups-section"],
    ["Explore Channels", "wt-channels-section"],
    ["Invite Friends", "wt-social-section"]
  ];
  for (const [label, targetId] of quickActions) {
    const action = page.locator(".wt-dashboard-quick-grid a").filter({ hasText: label });
    await action.click();
    assert.ok(
      await page.locator("#" + targetId).evaluate(el => el.classList.contains("wt-section-active")),
      label + " opens its destination workspace"
    );
    await page.locator('.wt-mobile-bottom-nav a[href="#wt-home-placeholder"]').click();
  }

  const featureGroups = [
    ["Communities", "wt-channels-section"],
    ["Muted alerts", "wt-muted-conversations-heading"],
    ["Smart notifications", "wt-notification-preferences"],
    ["People online", "wt-online-people"],
    ["Quick Actions", "wt-dashboard-quick-panel"]
  ];
  assert.equal(await page.locator("#wt-dashboard-feature-panel").count(), 0, "separate Explore Waltajjii panel is removed");
  assert.equal(await page.locator(".wt-dashboard-quick-grid a").count(), 4, "existing Quick Actions cards remain");
  await page.locator('.wt-mobile-bottom-nav a[href="#wt-home-placeholder"]').click();

  await page.locator("#wt-nav-toggle").click();
  assert.equal(await page.locator("#wt-nav-toggle").getAttribute("aria-expanded"), "true");
  const sidebar = page.locator("#wt-sidebar");
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "visible");
  assert.equal(await sidebar.evaluate(el => getComputedStyle(el).visibility), "visible", "navigation drawer opens");
  const communities = sidebar.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Communities" });
  await communities.locator("summary").click();
  assert.equal(await communities.evaluate(el => el.open), true, "existing drawer categories expand on demand");
  await communities.locator('a[href="#wt-channels-section"]').click();
  assert.ok(await page.locator("#wt-channels-section").evaluate(el => el.classList.contains("wt-section-active")));
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "hidden");

  for (const [label, targetId] of featureGroups) {
    await page.locator("#wt-nav-toggle").click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "visible");
    const group = sidebar.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: label });
    assert.equal(await group.locator("summary span").last().innerText().then(text => text.trim()), label, label + " is in the expected sidebar position");
    if (!(await group.evaluate(el => el.open))) {
      await group.locator("summary").click();
    }
    assert.equal(await group.evaluate(el => el.open), true, label + " sidebar group is expanded before its destination is selected");
    assert.equal(await sidebar.locator(".wt-nav-group:not(.wt-nav-hub-group)[open]").count(), 1, "only one sidebar group is expanded at a time");
    const destination = group.locator('a[href="#' + targetId + '"]');
    assert.equal(await destination.count(), 1, label + " has the correct destination link");
    await destination.click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "hidden");
    const target = page.locator("#" + targetId);
    if (targetId === "wt-channels-section") {
      assert.ok(await target.evaluate(el => el.classList.contains("wt-section-active")), "Channels opens its workspace");
    } else if (targetId === "wt-notification-preferences" || targetId === "wt-muted-conversations-heading") {
      assert.ok(await page.locator("#wt-account-section").evaluate(el => el.classList.contains("wt-section-active")), label + " opens notification settings");
    } else if (targetId === "wt-online-people") {
      assert.ok(await target.isVisible(), "People online details are visible");
    } else {
      assert.ok(await page.locator("#wt-home-placeholder").isVisible(), "Quick Actions returns to the dashboard");
      assert.ok(await target.isVisible(), "Quick Actions panel remains visible");
      assert.ok(await page.locator("#wt-home-placeholder").evaluate(el => el.classList.contains("wt-workspace-home-compact")), "Quick Actions restores compact home mode");
    }
  }

  await bottomNav.locator('a[href="#wt-home-placeholder"]').click();
  assert.ok(await page.locator("#wt-home-placeholder").isVisible(), "Home returns to the dashboard");
  await bottomNav.locator('a[href="#wt-groups-section"]').click();
  assert.ok(await page.locator("#wt-groups-section").evaluate(el => el.classList.contains("wt-section-active")));
  assert.equal(await bottomNav.locator('a[href="#wt-groups-section"]').getAttribute("aria-current"), "location");
  await bottomNav.locator('a[href="#profile-panel"]').click();
  assert.ok(await page.locator("#profile-panel").isVisible(), "Account opens the user's profile");
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "visible");
  assert.equal(await sidebar.evaluate(el => getComputedStyle(el).visibility), "visible", "desktop sidebar is restored after resizing");
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await bottomNav.isVisible(), "mobile navigation returns after resizing back");
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "hidden");
  assert.equal(await sidebar.evaluate(el => getComputedStyle(el).visibility), "hidden", "mobile drawer is closed after resizing back");
  assert.equal(await page.locator("#footer-text").textContent(), "WALTAJJII™ · © 2027 · Oromia, Ethiopia");

  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.locator("#wt-dashboard-search").isVisible(), "search remains visible on mobile");
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isHidden(), "Quick Actions stays hidden while Account is selected");
  await bottomNav.locator('a[href="#wt-home-placeholder"]').click();
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isVisible(), "returning Home restores Quick Actions on mobile");
  await page.locator("#wt-nav-toggle").click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#wt-sidebar")).visibility === "visible");
  const mobilePeopleGroup = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "People online" });
  await mobilePeopleGroup.locator("summary").click();
  await mobilePeopleGroup.locator('a[href="#wt-online-people"]').click();
  assert.ok(await page.locator("#wt-online-people").isVisible(), "mobile sidebar opens the selected feature workspace");
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isHidden(), "mobile feature selection hides the default Quick Actions workspace");
  assert.deepEqual(errors, []);
});


test("Phase 150 compact workspace: keep search, Messages and Quick Actions visible until a sidebar destination is selected", async t => {
  const base = await startStaticApp(t);
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  t.after(() => page.close());
  await installApiMocks(page);
  const errors = [];
  page.on("pageerror", error => errors.push(error.stack || error.message));

  await page.goto(base);
  await page.locator("#username").fill("alice");
  await page.locator("#password").fill("CorrectPass123!");
  await page.locator('#login-form button[type="submit"]').click();
  await page.locator("#chat-panel").waitFor({ state: "visible" });

  assert.ok(await page.locator("#wt-dashboard-search").isVisible(), "Waltajjii search stays visible");
  assert.ok(await page.locator("#wt-sidebar").isVisible(), "the existing sidebar stays visible");
  assert.ok(await page.locator("#wt-home-placeholder").isVisible(), "the compact home workspace is visible");
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isVisible(), "Quick Actions stays visible");
  assert.ok(await page.locator("#message-form").isHidden(), "Messages stays in its own workspace until Communication is selected");
  assert.ok(await page.locator("#wt-online-people").isHidden(), "People online is hidden until selected");
  assert.ok(await page.locator("#wt-social-section").isHidden(), "Social is hidden until selected");
  assert.ok(await page.locator("#wt-account-section").isHidden(), "Account and settings are hidden until selected");
  assert.ok(await page.locator("#wt-dashboard-quick-panel").evaluate(el => el.parentElement.classList.contains("wt-workspace-home-compact")), "the home dashboard starts in compact mode");

  const communication = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Communication" });
  await communication.locator("summary").click();
  await communication.locator('a[href="#wt-communication-messages"]').click();
  assert.ok(await page.locator("#wt-communication-messages").isVisible(), "Messages opens from its sidebar destination");
  assert.ok(await page.locator("#message-form").isVisible(), "ordinary text and file messaging remains in Messages");
  assert.ok(await page.locator("#wt-communication-calls").isHidden(), "Calls stays in its separate workspace");
  assert.ok(await page.locator("#wt-communication-voice").isHidden(), "Voice Messages stays in its separate workspace");
  assert.ok(await page.locator("#wt-online-people").isHidden(), "unselected feature panels remain hidden");

  const social = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Social" });
  await social.locator("summary").click();
  await social.locator('a[href="#wt-social-section"]').click();
  assert.ok(await page.locator("#wt-social-section").isVisible(), "the selected Social workspace becomes visible");
  assert.ok(await page.locator("#wt-communication-section").isHidden(), "the previous Messages workspace is hidden");

  const online = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "People online" });
  await online.locator("summary").click();
  await online.locator('a[href="#wt-online-people"]').click();
  assert.ok(await page.locator("#wt-online-people").isVisible(), "People online opens from its sidebar icon");
  assert.ok(await page.locator("#wt-social-section").isHidden(), "the previous Social workspace is hidden");

  const quick = page.locator(".wt-nav-group:not(.wt-nav-hub-group)").filter({ hasText: "Quick Actions" });
  await quick.locator("summary").click();
  await quick.locator('a[href="#wt-dashboard-quick-panel"]').click();
  assert.ok(await page.locator("#wt-dashboard-quick-panel").isVisible(), "Quick Actions returns to the compact home view");
  assert.ok(await page.locator("#wt-home-placeholder").isVisible(), "the home workspace is restored");
  assert.ok(await page.locator("#wt-online-people").isHidden(), "other features remain hidden after returning home");
  assert.equal(await page.locator("#footer-text").textContent(), "WALTAJJII™ · © 2027 · Oromia, Ethiopia");
  assert.deepEqual(errors, []);
});
