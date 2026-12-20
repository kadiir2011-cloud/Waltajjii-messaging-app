"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("Phase 113 exposes authenticated search and conversation-media API routes", () => {
  const routes = read("src/routes/messages.js");
  assert.match(routes, /router\.get\("\/search", authenticate/);
  assert.match(routes, /router\.get\("\/media", authenticate/);
  assert.match(routes, /searchMessages\(db, req\.auth\.userId/);
  assert.match(routes, /listConversationMedia\(db, req\.auth\.userId/);
  assert.match(routes, /group_members WHERE group_id = \? AND user_id = \?/);
});

test("Phase 113 keeps media bytes behind the shared viewer-scoped authorization policy", () => {
  const uploads = read("src/routes/uploads.js");
  assert.match(uploads, /router\.get\("\/:filename", authenticate/);
  assert.match(uploads, /findVisibleMediaReference\(db, req\.auth\.userId, filename\)/);
  assert.match(uploads, /Cache-Control", "private, no-store"/);
  const policy = read("src/security/media-access-policy.js");
  assert.match(policy, /FROM messages[\s\S]*sender_id = \? OR receiver_id = \?/);
  assert.match(policy, /FROM group_messages gm[\s\S]*JOIN group_members member/);
  assert.match(policy, /deleted_at IS NULL/);
  assert.match(policy, /message_hidden_for/);
  const service = read("src/services/message-discovery-service.js");
  assert.match(service, /deleted_at IS NULL/);
  assert.match(service, /message_hidden_for/);
  assert.match(service, /group_members mine/);
  assert.match(service, /ESCAPE '!'/);
});

test("Phase 113 search results and media gallery use safe text rendering and on-demand previews", () => {
  const html = read("public/index.html");
  const app = read("public/app.js");
  for (const id of [
    "wt-message-search-form", "wt-message-search-input", "wt-message-search-scope",
    "wt-message-search-results", "wt-media-gallery-panel", "wt-media-gallery-load",
    "wt-media-gallery-items"
  ]) assert.ok(html.includes('id="' + id + '"'), "Missing discovery UI element: " + id);
  assert.match(app, /\/api\/messages\/search\?q=/);
  assert.match(app, /\/api\/messages\/media\?/);
  assert.match(app, /\/api\/uploads\/" \+ encodeURIComponent\(item\.mediaPath\)/);
  assert.match(app, /headers: \{ Authorization: "Bearer " \+ token \}/);
  assert.match(app, /preview\.textContent/);
  assert.match(app, /URL\.revokeObjectURL/);
  assert.doesNotMatch(app, /wt-message-search-results[\s\S]{0,1800}\.innerHTML\s*=/);
});
