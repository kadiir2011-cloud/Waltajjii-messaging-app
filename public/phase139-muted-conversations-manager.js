(function initWaltajjiiMutedConversationManager() {
  "use strict";

  function render() {
    const list = document.getElementById("wt-muted-conversations-list");
    const clearButton = document.getElementById("wt-unmute-all-conversations");
    if (!list) return;
    const api = window.WaltajjiiSmartNotifications;
    const entries = api && typeof api.listMutedDirect === "function" ? api.listMutedDirect() : [];
    list.replaceChildren();
    if (clearButton) clearButton.disabled = entries.length === 0;
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "profile-help";
      empty.textContent = "No muted conversations.";
      list.appendChild(empty);
      return;
    }
    for (const entry of entries) {
      const row = document.createElement("div");
      row.className = "row wt-muted-conversation-row";
      row.setAttribute("role", "listitem");
      row.style.cssText = "justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--wt-line,#e2e8f0)";
      const detail = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = entry.username;
      const expiry = document.createElement("p");
      expiry.className = "profile-help";
      expiry.textContent = entry.expiresAt === null
        ? "Muted until manually unmuted"
        : "Muted until " + new Date(entry.expiresAt).toLocaleString();
      detail.append(name, expiry);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      button.textContent = "Unmute";
      button.setAttribute("aria-label", "Unmute " + entry.username);
      button.addEventListener("click", () => {
        const changed = window.WaltajjiiSmartNotifications?.unmuteDirect(entry.username);
        const status = document.getElementById("wt-muted-conversations-status");
        if (status) status.textContent = changed ? "Alerts restored for " + entry.username + "." : "That mute was already cleared.";
        render();
      });
      row.append(detail, button);
      list.appendChild(row);
    }
  }

  function bind() {
    const clearButton = document.getElementById("wt-unmute-all-conversations");
    clearButton?.addEventListener("click", () => {
      const count = window.WaltajjiiSmartNotifications?.clearMutedDirect() || 0;
      const status = document.getElementById("wt-muted-conversations-status");
      if (status) status.textContent = count ? "Alerts restored for " + count + " conversation(s)." : "There were no muted conversations.";
      render();
    });
    document.addEventListener("wt:notification-mutes-changed", render);
    window.addEventListener("storage", event => {
      const username = String(window.WaltajjiiNotificationContext?.currentUsername || "device").toLowerCase();
      if (event.key === "waltajjii-smart-notifications:" + username) render();
    });
    window.addEventListener("focus", render);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
  else bind();
})();
