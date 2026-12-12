"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),n=fs.readFileSync(path.join(root,"public/phase118-smart-notifications.js"),"utf8"),c=fs.readFileSync(path.join(root,"public/phase140-group-notification-controls.js"),"utf8"),h=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
test("group mute records are account-scoped, normalized and bounded",()=>{assert.match(n,/mutedGroups:\s*\[\]/);assert.match(n,/Array\.isArray\(saved\.mutedGroups\)/);assert.match(n,/slice\(-100\)/);assert.match(n,/STORAGE_PREFIX\s*=\s*"waltajjii-smart-notifications:"/);});
test("muted groups suppress only group alerts while preserving global modes",()=>{assert.match(n,/function isGroupMuted\(groupId\)/);assert.match(n,/isGroupMuted\(data\.groupId\)/);assert.match(n,/groupNotificationMode\(data\.groupId\) === "off"/);assert.match(n,/socket\.on\("group:message"/);assert.match(n,/isGroupOpen\(data\.groupId\)/);});
test("group mute API supports durations, expiry and bulk or individual unmute",()=>{for(const x of ["listMutedGroups()","unmuteGroup(groupId)","clearMutedGroups()","muteCurrentGroupFor(durationMs = 0)","toggleCurrentGroupMute()","currentGroupMuteExpiry()"])assert.ok(n.includes(x),x);assert.match(n,/Math\.min\(duration, 24 \* 60 \* 60 \* 1000\)/);assert.match(n,/entry\.expiresAt <= Date\.now\(\)/);});
test("group controls are accessible and explain alert-only behavior",()=>{assert.match(h,/id="wt-mute-group-conversation"/);assert.match(h,/id="wt-mute-group-duration"/);assert.match(h,/aria-label="Group notification mute duration"/);assert.match(c,/aria-pressed/);assert.match(c,/Messages and unread counts are unchanged/);});
test("muted group manager uses text nodes and supports single and bulk unmute",()=>{assert.match(c,/name\.textContent=option\?option\.textContent:"Group "/);assert.doesNotMatch(c,/innerHTML\s*=/);assert.match(c,/unmuteGroup\(entry\.groupId\)/);assert.match(c,/clearMutedGroups\(\)/);assert.match(h,/id="wt-muted-groups-list"/);assert.match(h,/id="wt-unmute-all-groups"/);});
test("selected group controls synchronize after opening a group",()=>{assert.match(c,/getElementById\("load-group-button"\)/);assert.match(c,/setTimeout\(sync,0\)/);});
test("group mute manager refreshes across tabs and visibility changes",()=>{assert.match(c,/addEventListener\("storage"/);assert.match(c,/addEventListener\("visibilitychange"/);assert.match(c,/currentUsername/);});

function createTimedMuteHarness(startTime, savedPreferences = {}) {
  let now = startTime;
  const values = new Map([["waltajjii-smart-notifications:testuser", JSON.stringify(savedPreferences)]]);
  class SimulatedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const document = {
    readyState: "loading",
    hidden: false,
    getElementById() { return null; },
    addEventListener() {},
    dispatchEvent() {}
  };
  const window = { WaltajjiiNotificationContext: { currentUsername: "TestUser", activeGroupId: "group-42", activeConversationKind: "group" }, setTimeout() {} };
  const localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  vm.runInNewContext(n, { window, document, localStorage, Date: SimulatedDate, Event: class Event {} });
  return {
    api: window.WaltajjiiSmartNotifications,
    advance(ms) { now += ms; },
    stored() { return JSON.parse(values.get("waltajjii-smart-notifications:testuser") || "{}"); }
  };
}

test("simulated clock keeps a timed group mute active before its expiry", () => {
  const clock = createTimedMuteHarness(1_800_000_000_000);
  assert.equal(clock.api.muteCurrentGroupFor(60 * 60 * 1000), true);
  assert.equal(clock.api.isCurrentGroupMuted(), true);
  assert.equal(clock.api.currentGroupMuteExpiry(), 1_800_003_600_000);
  clock.advance(60 * 60 * 1000 - 1);
  assert.equal(clock.api.isCurrentGroupMuted(), true);
});

test("simulated clock automatically unmutes a group at the exact expiry boundary", () => {
  const clock = createTimedMuteHarness(1_800_000_000_000);
  clock.api.muteCurrentGroupFor(60 * 60 * 1000);
  clock.advance(60 * 60 * 1000);
  assert.equal(clock.api.isCurrentGroupMuted(), false);
  assert.equal(clock.api.listMutedGroups().length, 0);
  assert.deepEqual(clock.stored().mutedGroups, []);
});

test("simulated clock expires 8-hour and 24-hour group mutes without manual unmute", () => {
  for (const duration of [8 * 60 * 60 * 1000, 24 * 60 * 60 * 1000]) {
    const clock = createTimedMuteHarness(1_800_000_000_000);
    clock.api.muteCurrentGroupFor(duration);
    clock.advance(duration + 1);
    assert.equal(clock.api.isCurrentGroupMuted(), false, String(duration));
    assert.equal(clock.api.listMutedGroups().length, 0);
  }
});

test("expired persisted group mutes are discarded when preferences load", () => {
  const now = 1_800_000_000_000;
  const clock = createTimedMuteHarness(now, {
    groups: "all",
    mutedGroups: [
      { groupId: "group-42", expiresAt: now },
      { groupId: "group-older", expiresAt: now - 1 },
      { groupId: "group-forever", expiresAt: null }
    ]
  });
  assert.equal(clock.api.isCurrentGroupMuted(), false);
  assert.deepEqual(JSON.parse(JSON.stringify(clock.api.listMutedGroups())), [{ groupId: "group-forever", expiresAt: null }]);
  assert.deepEqual(clock.stored().mutedGroups, [{ groupId: "group-forever", expiresAt: null }]);
});
