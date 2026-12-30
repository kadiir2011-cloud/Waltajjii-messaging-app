/* Phase 206: private browser-local reading list for useful links and resources. */
"use strict";
(() => {
  const KEY = "waltajjii-phase206-reading-list";
  const MAX_ITEMS = 100;
  const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const safeUrl = value => {
    try {
      const url = new URL(String(value || "").trim());
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch { return ""; }
  };
  const read = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.slice(0, MAX_ITEMS).map(item => {
        if (!item || typeof item !== "object") return null;
        const url = safeUrl(item.url), title = clean(item.title, 140);
        if (!url || !title) return null;
        return {
          id: clean(item.id, 80) || "link-" + Math.random().toString(36).slice(2),
          title, url, category: clean(item.category, 50),
          note: clean(item.note, 500), savedAt: Number.isFinite(Number(item.savedAt)) ? Number(item.savedAt) : Date.now(),
          read: item.read === true
        };
      }).filter(Boolean);
    } catch { return []; }
  };
  let items = read(), filter = "all";
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(items)); return true; }
    catch { return false; }
  };
  const init = () => {
    if (document.documentElement.dataset.phase206Ready === "true") return;
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase206Ready = "true";
    const trigger = document.createElement("button");
    trigger.type = "button"; trigger.className = "wt-phase206-trigger";
    trigger.textContent = "My Reading List"; trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-label", "Open your private reading list");
    actions.append(trigger);
    const dialog = document.createElement("dialog");
    dialog.className = "wt-phase206-dialog"; dialog.setAttribute("aria-labelledby", "wt-phase206-title");
    dialog.innerHTML = `
      <header class="wt-phase206-head"><div><p class="wt-phase206-eyebrow">YOUR PERSONAL LIBRARY</p><h2 id="wt-phase206-title">My Reading List</h2><p>Keep useful articles, learning resources and links together.</p></div><button type="button" class="wt-phase206-close" aria-label="Close reading list">×</button></header>
      <section class="wt-phase206-content">
        <p class="wt-phase206-privacy"><strong>Private by design:</strong> saved links and notes stay in this browser on this device. They are not synced to your Waltajjii account or sent to Waltajjii servers.</p>
        <form class="wt-phase206-form">
          <label for="wt-phase206-title-input">Resource title</label><input id="wt-phase206-title-input" name="title" required maxlength="140" placeholder="e.g. Research article or learning resource">
          <label for="wt-phase206-url">Web address (HTTPS or HTTP)</label><input id="wt-phase206-url" name="url" type="url" required maxlength="2000" placeholder="https://example.org">
          <div class="wt-phase206-fields"><label>Category<input name="category" maxlength="50" placeholder="Learning, work, news..."></label><label>Short note<input name="note" maxlength="500" placeholder="Why you saved it"></label></div>
          <button type="submit">Save resource</button>
        </form>
        <div class="wt-phase206-list-head"><h3>Saved resources</h3><div class="wt-phase206-filters" role="group" aria-label="Filter reading list"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="unread" aria-pressed="false">To read</button><button type="button" data-filter="read" aria-pressed="false">Read</button></div></div>
        <label class="wt-phase206-search-label" for="wt-phase206-search">Search saved resources</label><input id="wt-phase206-search" class="wt-phase206-search" type="search" maxlength="100" placeholder="Search title, category or note">
        <p class="wt-phase206-summary" aria-live="polite"></p><ul class="wt-phase206-list" aria-label="Saved reading resources"></ul>
        <div class="wt-phase206-list-actions"><button type="button" class="wt-phase206-export secondary">Export reading list</button><button type="button" class="wt-phase206-clear secondary">Clear reading list</button></div>
        <p class="wt-phase206-status" role="status" aria-live="polite"></p>
      </section>
      <footer class="wt-phase206-foot"><button type="button" class="wt-phase206-done">Done</button></footer>`;
    document.body.append(dialog);
    const $ = selector => dialog.querySelector(selector);
    const status = $(".wt-phase206-status"), list = $(".wt-phase206-list");
    const announce = message => { status.textContent = message; };
    const save = message => announce(persist() ? message : "Browser storage is unavailable; changes may not persist after this session.");
    const render = () => {
      dialog.querySelectorAll("[data-filter]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
      const query = $(".wt-phase206-search").value.trim().toLocaleLowerCase();
      const visible = items.filter(item => (filter === "all" || (filter === "read" ? item.read : !item.read)) &&
        (!query || [item.title, item.category, item.note, item.url].join(" ").toLocaleLowerCase().includes(query)));
      $(".wt-phase206-summary").textContent = items.length + " saved · " + items.filter(item => !item.read).length + " to read · " + items.filter(item => item.read).length + " read";
      list.replaceChildren();
      if (!visible.length) {
        const empty = document.createElement("li"); empty.className = "wt-phase206-empty";
        empty.textContent = items.length ? "No resources match this view." : "Your reading list is empty. Save a useful link above.";
        list.append(empty);
      }
      visible.forEach(item => {
        const row = document.createElement("li"); row.className = "wt-phase206-item" + (item.read ? " is-read" : "");
        const heading = document.createElement("a"); heading.href = item.url; heading.target = "_blank"; heading.rel = "noopener noreferrer"; heading.textContent = item.title;
        const meta = document.createElement("p"); meta.className = "wt-phase206-meta";
        meta.textContent = [item.category, item.note, item.read ? "Read" : "To read"].filter(Boolean).join(" · ");
        const controls = document.createElement("div"); controls.className = "wt-phase206-item-actions";
        const toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "secondary";
        toggle.textContent = item.read ? "Mark unread" : "Mark read";
        toggle.setAttribute("aria-label", (item.read ? "Mark unread: " : "Mark read: ") + item.title);
        toggle.addEventListener("click", () => { item.read = !item.read; save(item.read ? "Marked as read." : "Marked as unread."); render(); });
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "secondary"; remove.textContent = "Remove";
        remove.setAttribute("aria-label", "Remove " + item.title);
        remove.addEventListener("click", () => { items = items.filter(entry => entry.id !== item.id); save("Resource removed."); render(); });
        controls.append(toggle, remove); row.append(heading, meta, controls); list.append(row);
      });
    };
    $(".wt-phase206-form").addEventListener("submit", event => {
      event.preventDefault();
      const form = event.currentTarget, title = clean(form.elements.title.value, 140), url = safeUrl(form.elements.url.value);
      if (!title || !url) { announce("Enter a title and a valid HTTP or HTTPS web address."); return; }
      if (items.length >= MAX_ITEMS) { announce("The reading list is limited to 100 resources. Remove an item before adding another."); return; }
      if (items.some(item => item.url === url)) { announce("That web address is already in your reading list."); return; }
      items.unshift({ id: "link-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
        title, url, category: clean(form.elements.category.value, 50), note: clean(form.elements.note.value, 500), savedAt: Date.now(), read: false });
      form.reset(); save("Resource saved on this device."); render(); form.elements.title.focus();
    });
    dialog.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => { filter = button.dataset.filter; render(); }));
    $(".wt-phase206-search").addEventListener("input", render);
    $(".wt-phase206-clear").addEventListener("click", () => {
      if (!items.length || !window.confirm("Clear all resources saved in this browser's reading list?")) return;
      items = []; save("Reading list cleared on this device."); render();
    });
    $(".wt-phase206-export").addEventListener("click", () => {
      try {
        const payload = { format: "waltajjii-reading-list", version: 1, exportedAt: new Date().toISOString(),
          notice: "Browser-local saved links only; no account or server data.", items };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob), anchor = document.createElement("a");
        anchor.href = url; anchor.download = "waltajjii-reading-list.json";
        document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
        announce("Reading list export prepared.");
      } catch { announce("The browser could not prepare the reading list export."); }
    });
    const close = () => dialog.close();
    trigger.addEventListener("click", () => { items = read(); render(); announce(""); dialog.showModal(); });
    $(".wt-phase206-close").addEventListener("click", close);
    $(".wt-phase206-done").addEventListener("click", close);
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    window.addEventListener("storage", event => { if (event.key === KEY && !dialog.open) items = read(); });
    render();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
