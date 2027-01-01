const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const source = fs.readFileSync(path.join(root, "public/phase118-smart-notifications.js"), "utf8");
const html = fs.readFileSync(path.join(root, "public/index.html"), "utf8");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/phase56-api-frontend-regression.yml"), "utf8");

test("Phase 118 defaults to private previews off and account-local preferences", () => {
  assert.match(source, /previews:\s*false/);
  assert.match(source, /waltajjii-smart-notifications:/);
  assert.match(source, /currentUsername\.toLowerCase\(\)/);
  assert.match(source, /localStorage\.setItem\(accountKey\(\)/);
});
test("Phase 118 supports direct, mention-focused group, and activity notifications", () => {
  assert.match(source, /socket\.on\("message:new"/);
  assert.match(source, /socket\.on\("group:message"/);
  assert.match(source, /socket\.on\("notifications:update"/);
  assert.match(source, /groups: "mentions"/);
  assert.match(source, /data\.isAnnouncement === true \|\| data\.isAnnouncement === 1 \|\| data\.isAnnouncement === "1"/);
});
test("Phase 118 suppresses alerts for the open conversation and during quiet hours", () => {
  assert.match(source, /isDirectConversationOpen\(data\.sender\)/);
  assert.match(source, /isGroupOpen\(data\.groupId\)/);
  assert.match(source, /function isQuietNow/);
  assert.match(source, /if \(isQuietNow\(\)\) return/);
});
test("Phase 118 requests desktop permission only after an explicit click", () => {
  assert.match(source, /wt-notify-request-permission/);
  assert.match(source, /Notification\.requestPermission\(\)/);
  assert.match(source, /notice\.onclick/);
  assert.match(source, /document\.hidden && preferences\.desktop/);
});
test("Phase 118 exposes accessible settings and loads after Phase 117", () => {
  assert.match(html, /id="wt-notification-preferences"/);
  assert.match(html, /id="wt-notify-groups"/);
  assert.match(html, /id="wt-notify-quiet-start"/);
  assert.match(html, /id="wt-notification-preferences-status"[^>]*aria-live="polite"/);
  assert.ok(html.indexOf('src="/phase118-smart-notifications.js"') > html.indexOf('src="/phase117-live-activity.js"'));
});
test("Phase 118 contract test is included in the regression workflow", () => {
  assert.match(workflow, /test\/phase118-smart-notifications\.test\.js/);
});

test("Phase 118 is connected to the app's private messaging scope", () => {
  const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
  assert.match(app, /window\.WaltajjiiNotificationContext\s*=\s*\{/);
  assert.match(app, /window\.WaltajjiiSmartNotifications\?\.register\(socket\)/);
  assert.match(source, /window\.WaltajjiiSmartNotifications\s*=\s*\{/);
  assert.match(source, /register\(socket\)\s*\{/);
  assert.doesNotMatch(source, /typeof registerMessagingSocketHandlers/);
});

test("Phase 118 matches the active conversation type and handles SQLite announcement flags", () => {
  const app = fs.readFileSync(path.join(root, "public/app.js"), "utf8");
  assert.match(app, /get activeConversationKind\(\)\s*\{\s*return activeConversationKind;/);
  assert.match(source, /activeConversationKind === "direct"/);
  assert.match(source, /activeConversationKind === "group"/);
  assert.match(source, /data\.isAnnouncement === true \|\| data\.isAnnouncement === 1 \|\| data\.isAnnouncement === "1"/);
});
