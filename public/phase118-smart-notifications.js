(function initWaltajjiiSmartNotifications() {
  "use strict";
  const STORAGE_PREFIX = "waltajjii-smart-notifications:";
  const DEFAULTS = Object.freeze({ direct: true, groups: "mentions", activity: true, desktop: false, previews: false, quietEnabled: false, quietStart: "22:00", quietEnd: "07:00", mutedDirect: [], mutedGroups: [], groupNotificationModes: [] });
  let preferences = { ...DEFAULTS }, loadedAccount = null, toastHost = null, statusNode = null;
  const seen = new Set();

  function accountKey() {
    const username = typeof window.WaltajjiiNotificationContext?.currentUsername === "string" && window.WaltajjiiNotificationContext.currentUsername ? window.WaltajjiiNotificationContext.currentUsername.toLowerCase() : "device";
    return STORAGE_PREFIX + username;
  }
  function loadPreferences() {
    const key = accountKey();
    if (key === loadedAccount) return;
    loadedAccount = key;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "{}");
      preferences = {
        ...DEFAULTS, ...saved,
        groups: ["all", "mentions", "off"].includes(saved.groups) ? saved.groups : DEFAULTS.groups,
        quietStart: /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.quietStart || "") ? saved.quietStart : DEFAULTS.quietStart,
        quietEnd: /^([01]\d|2[0-3]):[0-5]\d$/.test(saved.quietEnd || "") ? saved.quietEnd : DEFAULTS.quietEnd,
        mutedDirect: Array.isArray(saved.mutedDirect) ? saved.mutedDirect.map(value => {
          if (typeof value === "string") return { username: value.toLowerCase(), expiresAt: null };
          if (!value || typeof value.username !== "string") return null;
          const expiresAt = value.expiresAt === null ? null : Number(value.expiresAt);
          return expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > Date.now())
            ? { username: value.username.trim().toLowerCase(), expiresAt } : null;
        }).filter(value => value && value.username).slice(-100) : [],
        groupNotificationModes: Array.isArray(saved.groupNotificationModes) ? saved.groupNotificationModes.map(value => { if (!value || (typeof value.groupId !== "string" && typeof value.groupId !== "number") || !["all", "mentions", "off"].includes(value.mode)) return null; const groupId = String(value.groupId).trim(); return groupId ? { groupId, mode: value.mode } : null; }).filter(Boolean).slice(-100) : [],
        mutedGroups: Array.isArray(saved.mutedGroups) ? saved.mutedGroups.map(value => {
          if (!value || (typeof value.groupId !== "string" && typeof value.groupId !== "number")) return null;
          const groupId = String(value.groupId).trim();
          const expiresAt = value.expiresAt === null ? null : Number(value.expiresAt);
          return groupId && (expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > Date.now())) ? { groupId, expiresAt } : null;
        }).filter(Boolean).slice(-100) : []
      };
    } catch { preferences = { ...DEFAULTS }; }
    syncControls();
  }
  function savePreferences() {
    loadPreferences();
    try {
      localStorage.setItem(accountKey(), JSON.stringify(preferences));
      document.dispatchEvent(new Event("wt:notification-mutes-changed"));
      if (statusNode) statusNode.textContent = "Notification preferences are saved on this device for this account.";
    } catch {
      if (statusNode) statusNode.textContent = "Preferences apply for this session but could not be saved by this browser.";
    }
  }
  function isQuietNow(now = new Date()) {
    if (!preferences.quietEnabled) return false;
    const toMinutes = value => {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
      const [hours, minutes] = value.split(":").map(Number);
      return hours * 60 + minutes;
    };
    const start = toMinutes(preferences.quietStart), end = toMinutes(preferences.quietEnd);
    if (start === null || end === null || start === end) return false;
    const current = now.getHours() * 60 + now.getMinutes();
    return start < end ? current >= start && current < end : current >= start || current < end;
  }
  function isDirectConversationOpen(sender) {
    return !document.hidden && window.WaltajjiiNotificationContext?.activeConversationKind === "direct" && window.WaltajjiiNotificationContext?.recipient?.value === sender;
  }
  function isDirectMuted(username) {
    const key = String(username || "").trim().toLowerCase();
    if (!key) return false;
    const entry = preferences.mutedDirect.find(value => value.username === key);
    if (!entry) return false;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      preferences.mutedDirect = preferences.mutedDirect.filter(value => value.username !== key);
      savePreferences();
      return false;
    }
    return true;
  }
  function currentDirectMuteExpiry(username) {
    const key = String(username || "").trim().toLowerCase();
    const entry = preferences.mutedDirect.find(value => value.username === key);
    return entry ? entry.expiresAt : null;
  }
  function isGroupOpen(groupId) {
    return !document.hidden && window.WaltajjiiNotificationContext?.activeConversationKind === "group" && String(window.WaltajjiiNotificationContext?.activeGroupId) === String(groupId);
  }
  function isGroupMuted(groupId) {
    const key = String(groupId ?? "").trim();
    if (!key) return false;
    const entry = preferences.mutedGroups.find(value => value.groupId === key);
    if (!entry) return false;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      preferences.mutedGroups = preferences.mutedGroups.filter(value => value.groupId !== key);
      savePreferences();
      return false;
    }
    return true;
  }
  function groupNotificationMode(groupId) { const key = String(groupId ?? "").trim(); const entry = preferences.groupNotificationModes.find(value => value.groupId === key); return entry ? entry.mode : preferences.groups; }
  function currentGroupMuteExpiry(groupId) {
    const entry = preferences.mutedGroups.find(value => value.groupId === String(groupId ?? "").trim());
    return entry ? entry.expiresAt : null;
  }
  function ensureToastHost() {
    if (toastHost || !document.body) return;
    toastHost = document.createElement("div");
    toastHost.id = "wt-smart-notification-toasts";
    toastHost.setAttribute("aria-live", "polite");
    toastHost.setAttribute("aria-relevant", "additions");
    toastHost.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:9999;display:grid;gap:8px;width:min(360px,calc(100vw - 32px));";
    document.body.appendChild(toastHost);
  }
  function showToast(title, body) {
    ensureToastHost();
    if (!toastHost) return;
    const card = document.createElement("div");
    card.style.cssText = "background:#102b3a;color:#fff;border:1px solid #2b6670;border-radius:14px;padding:12px 14px;box-shadow:0 8px 28px #0003;";
    const heading = document.createElement("strong"), detail = document.createElement("div");
    heading.textContent = title; detail.textContent = body;
    detail.style.cssText = "margin-top:4px;font-size:.9rem;overflow-wrap:anywhere;";
    card.append(heading, detail); toastHost.appendChild(card);
    window.setTimeout(() => card.remove(), 6500);
  }
  function notificationBody(data, fallback) {
    if (!preferences.previews) return data && (data.mediaPath || data.mediaType) ? "You received a media message." : fallback;
    const text = String(data?.body || "").trim();
    return text ? text.slice(0, 140) : fallback;
  }
  function deliver(kind, title, body, id) {
    loadPreferences();
    if (isQuietNow()) return;
    const key = String(kind) + ":" + String(id ?? title);
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 250) seen.delete(seen.values().next().value);
    document.dispatchEvent(new CustomEvent("wt:notification-center-event", { detail: { kind, title, body, id: key, createdAt: Date.now() } }));
    if (document.hidden && preferences.desktop && "Notification" in window && Notification.permission === "granted") {
      try {
        const notice = new Notification(title, { body, tag: "waltajjii-" + key, renotify: false });
        notice.onclick = () => { window.focus(); notice.close(); };
        return;
      } catch { /* Fall back to an in-app notice. */ }
    }
    showToast(title, body);
  }
  function syncControls() {
    const values = {
      "wt-notify-direct": preferences.direct, "wt-notify-groups": preferences.groups,
      "wt-notify-activity": preferences.activity, "wt-notify-desktop": preferences.desktop,
      "wt-notify-previews": preferences.previews, "wt-notify-quiet": preferences.quietEnabled,
      "wt-notify-quiet-start": preferences.quietStart, "wt-notify-quiet-end": preferences.quietEnd
    };
    for (const [id, value] of Object.entries(values)) {
      const control = document.getElementById(id);
      if (control) control[control.type === "checkbox" ? "checked" : "value"] = value;
    }
    const desktopToggle = document.getElementById("wt-notify-desktop");
    if (desktopToggle) desktopToggle.disabled = !("Notification" in window) || Notification.permission !== "granted";
    const permission = document.getElementById("wt-notify-permission-status");
    if (permission) permission.textContent = !("Notification" in window)
      ? "Desktop notifications are not supported by this browser."
      : "Browser permission: " + Notification.permission + ".";
  }
  function bindControls() {
    statusNode = document.getElementById("wt-notification-preferences-status");
    loadPreferences();
    const bind = (id, key, transform = value => value) => {
      const control = document.getElementById(id);
      if (!control) return;
      control.addEventListener("change", () => {
        loadPreferences();
        preferences[key] = transform(control.type === "checkbox" ? control.checked : control.value);
        savePreferences(); syncControls();
      });
    };
    bind("wt-notify-direct", "direct", Boolean);
    bind("wt-notify-groups", "groups", value => ["all", "mentions", "off"].includes(value) ? value : "mentions");
    bind("wt-notify-activity", "activity", Boolean);
    bind("wt-notify-desktop", "desktop", Boolean);
    bind("wt-notify-previews", "previews", Boolean);
    bind("wt-notify-quiet", "quietEnabled", Boolean);
    bind("wt-notify-quiet-start", "quietStart", value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : DEFAULTS.quietStart);
    bind("wt-notify-quiet-end", "quietEnd", value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : DEFAULTS.quietEnd);
    document.getElementById("wt-notify-request-permission")?.addEventListener("click", async () => {
      if (!("Notification" in window)) {
        if (statusNode) statusNode.textContent = "This browser does not support desktop notifications.";
        return;
      }
      try {
        const permission = await Notification.requestPermission();
        preferences.desktop = permission === "granted";
        savePreferences(); syncControls();
        if (statusNode) statusNode.textContent = permission === "granted"
          ? "Desktop notifications are enabled for this browser."
          : "Desktop notifications were not enabled. In-app alerts remain available.";
      } catch {
        if (statusNode) statusNode.textContent = "The browser could not request notification permission.";
      }
    });
    syncControls();
    const muteButton = document.getElementById("wt-mute-direct-conversation");
    const muteStatus = document.getElementById("wt-mute-direct-status");
    const muteDuration = document.getElementById("wt-mute-direct-duration");
    function syncMuteButton() {
      const username = window.WaltajjiiNotificationContext?.recipient?.value || "";
      if (!muteButton) return;
      muteButton.disabled = !username;
      const muted = Boolean(username && window.WaltajjiiSmartNotifications?.isCurrentDirectMuted());
      const expiresAt = muted ? window.WaltajjiiSmartNotifications?.currentDirectMuteExpiry() : null;
      muteButton.textContent = muted ? "Unmute selected conversation" : "Mute selected conversation";
      muteButton.setAttribute("aria-pressed", muted ? "true" : "false");
      if (muteStatus && muted && expiresAt) {
        muteStatus.textContent = "Alerts are muted until " + new Date(expiresAt).toLocaleString() + " on this browser.";
      }
    }
    muteButton?.addEventListener("click", () => {
      const currentlyMuted = window.WaltajjiiSmartNotifications?.isCurrentDirectMuted();
      const muted = currentlyMuted
        ? window.WaltajjiiSmartNotifications?.toggleCurrentDirectMute()
        : window.WaltajjiiSmartNotifications?.muteCurrentDirectFor(Number(muteDuration?.value || 0));
      if (muteStatus) muteStatus.textContent = muted
        ? "Alerts from this direct conversation are muted on this browser."
        : "Alerts from this direct conversation are enabled on this browser.";
      syncMuteButton();
    });
    document.getElementById("recipient")?.addEventListener("change", syncMuteButton);
    syncMuteButton();
  }
  function mentionForCurrentUser(body) {
    if (typeof window.WaltajjiiNotificationContext?.currentUsername !== "string" || !window.WaltajjiiNotificationContext.currentUsername) return false;
    const escaped = window.WaltajjiiNotificationContext.currentUsername.replace(/[.*+?^\x24{}()|[\]\\]/g, "\\$&");
    return new RegExp("@" + escaped + "(?![A-Za-z0-9_])", "i").test(String(body || ""));
  }

  window.WaltajjiiSmartNotifications = {
    listMutedDirect() {
      loadPreferences();
      const active = preferences.mutedDirect.filter(entry => entry.expiresAt === null || entry.expiresAt > Date.now());
      if (active.length !== preferences.mutedDirect.length) {
        preferences.mutedDirect = active;
        savePreferences();
      }
      return active.map(entry => ({ username: entry.username, expiresAt: entry.expiresAt }));
    },
    unmuteDirect(username) {
      loadPreferences();
      const key = String(username || "").trim().toLowerCase();
      if (!key) return false;
      const before = preferences.mutedDirect.length;
      preferences.mutedDirect = preferences.mutedDirect.filter(entry => entry.username !== key);
      if (preferences.mutedDirect.length === before) return false;
      savePreferences();
      return true;
    },
    listMutedGroups() {
      loadPreferences();
      const active = preferences.mutedGroups.filter(entry => entry.expiresAt === null || entry.expiresAt > Date.now());
      if (active.length !== preferences.mutedGroups.length) { preferences.mutedGroups = active; savePreferences(); }
      return active.map(entry => ({ groupId: entry.groupId, expiresAt: entry.expiresAt }));
    },
    unmuteGroup(groupId) {
      loadPreferences(); const key = String(groupId ?? "").trim(); if (!key) return false;
      const before = preferences.mutedGroups.length;
      preferences.mutedGroups = preferences.mutedGroups.filter(entry => entry.groupId !== key);
      if (before === preferences.mutedGroups.length) return false;
      savePreferences(); return true;
    },
    clearMutedGroups() {
      loadPreferences(); const count = preferences.mutedGroups.length;
      if (!count) return 0; preferences.mutedGroups = []; savePreferences(); return count;
    },
    listGroupNotificationModes() { loadPreferences(); return preferences.groupNotificationModes.map(entry => ({ groupId: entry.groupId, mode: entry.mode })); },
    getGroupNotificationMode(groupId) { loadPreferences(); return groupNotificationMode(groupId); },
    setGroupNotificationMode(groupId, mode) { loadPreferences(); const key = String(groupId ?? "").trim(); if (!key || !["default", "all", "mentions", "off"].includes(mode)) return false; preferences.groupNotificationModes = preferences.groupNotificationModes.filter(entry => entry.groupId !== key); if (mode !== "default") preferences.groupNotificationModes = [...preferences.groupNotificationModes, { groupId: key, mode }].slice(-100); savePreferences(); return true; },
    isCurrentGroupMuted() { loadPreferences(); const id = window.WaltajjiiNotificationContext?.activeGroupId; return id != null && isGroupMuted(id); },
    currentGroupMuteExpiry() { loadPreferences(); return currentGroupMuteExpiry(window.WaltajjiiNotificationContext?.activeGroupId); },
    muteCurrentGroupFor(durationMs = 0) {
      loadPreferences(); const id = String(window.WaltajjiiNotificationContext?.activeGroupId ?? "").trim(); if (!id) return false;
      const duration = Number(durationMs);
      const expiresAt = Number.isFinite(duration) && duration > 0 ? Date.now() + Math.min(duration, 24 * 60 * 60 * 1000) : null;
      preferences.mutedGroups = [...preferences.mutedGroups.filter(entry => entry.groupId !== id), { groupId: id, expiresAt }].slice(-100);
      savePreferences(); return true;
    },
    toggleCurrentGroupMute() {
      loadPreferences(); const id = String(window.WaltajjiiNotificationContext?.activeGroupId ?? "").trim(); if (!id) return false;
      if (isGroupMuted(id)) { preferences.mutedGroups = preferences.mutedGroups.filter(entry => entry.groupId !== id); savePreferences(); return false; }
      return this.muteCurrentGroupFor(0);
    },
    clearMutedDirect() {
      loadPreferences();
      const count = preferences.mutedDirect.length;
      if (!count) return 0;
      preferences.mutedDirect = [];
      savePreferences();
      return count;
    },
    isCurrentDirectMuted() {
      loadPreferences();
      const username = window.WaltajjiiNotificationContext?.recipient?.value;
      return Boolean(username && isDirectMuted(username));
    },
    currentDirectMuteExpiry() {
      loadPreferences();
      return currentDirectMuteExpiry(window.WaltajjiiNotificationContext?.recipient?.value || "");
    },
    muteCurrentDirectFor(durationMs = 0) {
      loadPreferences();
      const username = String(window.WaltajjiiNotificationContext?.recipient?.value || "").trim().toLowerCase();
      if (!username) return false;
      const duration = Number(durationMs);
      const expiresAt = Number.isFinite(duration) && duration > 0
        ? Date.now() + Math.min(duration, 24 * 60 * 60 * 1000) : null;
      preferences.mutedDirect = preferences.mutedDirect.filter(value => value.username !== username);
      preferences.mutedDirect = [...preferences.mutedDirect, { username, expiresAt }].slice(-100);
      savePreferences();
      return true;
    },
    toggleCurrentDirectMute() {
      loadPreferences();
      const username = String(window.WaltajjiiNotificationContext?.recipient?.value || "").trim().toLowerCase();
      if (!username) return false;
      if (isDirectMuted(username)) {
        preferences.mutedDirect = preferences.mutedDirect.filter(value => value.username !== username);
        savePreferences();
        return false;
      }
      return this.muteCurrentDirectFor(0);
    },
    register(socket) {
      if (!socket) return;
      loadPreferences();
      socket.on("message:new", data => {
        loadPreferences();
        if (!data || data.recipient !== window.WaltajjiiNotificationContext?.currentUsername || !preferences.direct || isDirectMuted(data.sender) || isDirectConversationOpen(data.sender)) return;
        deliver("direct", "New message from " + String(data.sender || "Waltajjii member"),
          notificationBody(data, "You have a new direct message."), data.id);
      });
      socket.on("group:message", data => {
        loadPreferences();
        if (!data || data.sender === window.WaltajjiiNotificationContext?.currentUsername || groupNotificationMode(data.groupId) === "off" || isGroupMuted(data.groupId) || isGroupOpen(data.groupId)) return;
        const mentioned = mentionForCurrentUser(data.body);
        const isAnnouncement = data.isAnnouncement === true || data.isAnnouncement === 1 || data.isAnnouncement === "1";
        if (groupNotificationMode(data.groupId) === "mentions" && !mentioned && !isAnnouncement) return;
        deliver("group", isAnnouncement ? "Group announcement" : "New group message",
          isAnnouncement ? "A group administrator posted an announcement."
            : notificationBody(data, mentioned ? "You were mentioned in a group." : "A group message arrived."),
          String(data.groupId) + ":" + String(data.id));
      });
      socket.on("notifications:update", data => {
        loadPreferences();
        if (!preferences.activity) return;
        deliver("activity", "Waltajjii update",
          data?.type === "group_event_reminder" ? "A group event reminder is due." : "You have a new Waltajjii notification.",
          data?.notificationId || data?.entityId || "activity-update");
      });
      socket.on("connect", loadPreferences);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindControls, { once: true });
  else bindControls();
})();
