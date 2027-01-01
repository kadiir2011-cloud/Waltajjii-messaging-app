"use strict";
(() => {
  const input = document.getElementById("message-input");
  const status = document.getElementById("wt-draft-status");
  if (!input || !status) return;
  const PREFIX = "waltajjii:draft:v1:";
  const MAX_LENGTH = 2000;
  function activeKey() {
    const context = window.WaltajjiiDraftContext;
    const username = String(context?.currentUsername || "").trim().toLowerCase();
    const recipient = String(context?.recipient?.value || "").trim().toLowerCase();
    if (!username || !recipient || username === recipient) return null;
    return PREFIX + encodeURIComponent(username) + ":" + encodeURIComponent(recipient);
  }
  function activate() {
    const key = activeKey();
    if (!key) { status.textContent = ""; return; }
    try {
      const value = sessionStorage.getItem(key) || "";
      input.value = value.slice(0, MAX_LENGTH);
      status.textContent = value ? "Draft restored on this device for this conversation." : "";
    } catch { status.textContent = "Draft saving is unavailable in this browser session."; }
  }
  function save() {
    const key = activeKey();
    if (!key) return;
    const value = String(input.value || "").slice(0, MAX_LENGTH);
    try {
      if (value) {
        sessionStorage.setItem(key, value);
        status.textContent = "Draft saved privately in this browser session.";
      } else {
        sessionStorage.removeItem(key);
        status.textContent = "";
      }
    } catch { status.textContent = "Draft could not be saved in this browser session."; }
  }
  function clearActive() {
    const key = activeKey();
    if (!key) return;
    try { sessionStorage.removeItem(key); } catch {}
    status.textContent = "";
  }
  function clearAccount(username) {
    const normalized = String(username || "").trim().toLowerCase();
    if (!normalized) return;
    const prefix = PREFIX + encodeURIComponent(normalized) + ":";
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(prefix)) sessionStorage.removeItem(key);
      }
    } catch {}
    input.value = "";
    status.textContent = "";
  }
  input.addEventListener("input", save);
  window.WaltajjiiDrafts = { activate, clearActive, clearAccount };
})();
