/* Phase 234: private, device-local notification center fed by the existing notification engine. */
"use strict";
(() => {
  const PREFIX = "waltajjii-notification-center:";
  const LIMIT = 100;
  let entries = [];
  let filter = "all";
  let host, list, count, status;
  const account = () => String(window.WaltajjiiNotificationContext?.currentUsername || "device").trim().toLowerCase() || "device";
  const storageKey = () => PREFIX + account();
  const persist = () => {
    try { localStorage.setItem(storageKey(), JSON.stringify(entries.slice(0, LIMIT))); return true; }
    catch { if (status) status.textContent = "History is available for this session but could not be saved on this device."; return false; }
  };
  const load = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey()) || "[]");
      entries = Array.isArray(parsed) ? parsed.filter(item => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.body === "string" && Number.isFinite(item.createdAt)).slice(0, LIMIT) : [];
    } catch { entries = []; }
  };
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  function render() {
    if (!host) return;
    const unread = entries.filter(item => !item.read).length;
    count.textContent = unread > 99 ? "99+" : String(unread);
    count.hidden = unread === 0;
    list.replaceChildren();
    const visible = entries.filter(item => filter === "all" || !item.read);
    if (!visible.length) {
      list.appendChild(make("p", filter === "unread" ? "You’re all caught up." : "No notifications yet.", "wt234-empty"));
      return;
    }
    visible.forEach(item => {
      const card = make("article", undefined, "wt234-item" + (item.read ? " is-read" : " is-unread"));
      const top = make("div", undefined, "wt234-item-top");
      top.append(make("strong", item.title), make("time", new Date(item.createdAt).toLocaleString()));
      card.appendChild(top);
      card.appendChild(make("p", item.body));
      if (!item.read) {
        const read = make("button", "Mark as read", "wt234-action");
        read.type = "button";
        read.addEventListener("click", () => { item.read = true; persist(); render(); });
        card.appendChild(read);
      }
      list.appendChild(card);
    });
  }
  function receive(event) {
    const detail = event?.detail;
    if (!detail || typeof detail.title !== "string" || typeof detail.body !== "string") return;
    const id = String(detail.id || Date.now() + ":" + Math.random());
    if (entries.some(item => item.id === id)) return;
    entries.unshift({ id, kind: String(detail.kind || "activity"), title: detail.title.slice(0, 120), body: detail.body.slice(0, 180), createdAt: Number(detail.createdAt) || Date.now(), read: false });
    entries = entries.slice(0, LIMIT);
    persist();
    render();
    if (host && host.hidden) {
      status.textContent = "New notification received.";
      window.setTimeout(() => { if (status) status.textContent = ""; }, 4000);
    }
  }
  function bind() {
    host = document.getElementById("wt234-center");
    if (!host) return;
    list = document.getElementById("wt234-list");
    count = document.getElementById("wt234-count");
    status = document.getElementById("wt234-status");
    const toggle = document.getElementById("wt234-toggle");
    const close = document.getElementById("wt234-close");
    const all = document.getElementById("wt234-filter-all");
    const unread = document.getElementById("wt234-filter-unread");
    const markAll = document.getElementById("wt234-mark-all");
    const clear = document.getElementById("wt234-clear");
    toggle?.addEventListener("click", () => { host.hidden = !host.hidden; toggle.setAttribute("aria-expanded", String(!host.hidden)); if (!host.hidden) render(); });
    close?.addEventListener("click", () => { host.hidden = true; toggle?.setAttribute("aria-expanded", "false"); toggle?.focus(); });
    all?.addEventListener("click", () => { filter = "all"; all.setAttribute("aria-pressed", "true"); unread?.setAttribute("aria-pressed", "false"); render(); });
    unread?.addEventListener("click", () => { filter = "unread"; unread.setAttribute("aria-pressed", "true"); all?.setAttribute("aria-pressed", "false"); render(); });
    markAll?.addEventListener("click", () => { entries.forEach(item => { item.read = true; }); persist(); render(); });
    clear?.addEventListener("click", () => { entries = []; persist(); render(); if (status) status.textContent = "Notification history cleared on this device."; });
    document.addEventListener("wt:notification-center-event", receive);
    window.addEventListener("storage", event => { if (event.key === storageKey()) { load(); render(); } });
    window.addEventListener("waltajjii:session", () => { load(); render(); });
    load();
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind, { once: true });
  else bind();
})();
