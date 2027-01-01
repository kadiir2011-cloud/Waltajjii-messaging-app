/* Phase 200: personal workspace, pinned destinations, and focus mode. */
"use strict";
(() => {
  const PINNED_KEY = "waltajjii-phase200-pinned";
  const RECENT_KEY = "waltajjii-phase200-recent";
  const FOCUS_KEY = "waltajjii-phase200-focus";
  const clean = value => String(value || "").replace(/\\s+/g, " ").trim();
  const read = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const init = () => {
    if (document.documentElement.dataset.phase200Ready === "true") return;
    const topbar = document.querySelector(".wt-dashboard-topbar");
    const actions = topbar?.querySelector(".wt-dashboard-topbar-actions");
    if (!topbar || !actions) return;
    document.documentElement.dataset.phase200Ready = "true";
    const getEntries = () => {
      const selectors = ".wt-sidebar a[href^='#'],.wt-dashboard-feature-grid a[href^='#'],.wt-dashboard-quick-grid a[href^='#'],.wt-mobile-bottom-nav a[href^='#']";
      const seen = new Set();
      return [...document.querySelectorAll(selectors)].map(link => {
        const label = clean(link.getAttribute("aria-label") || link.innerText || link.textContent);
        const href = link.getAttribute("href") || "";
        const key = href + "|" + label.toLocaleLowerCase();
        if (!label || seen.has(key)) return null;
        seen.add(key);
        return { key, label, href, link };
      }).filter(Boolean);
    };
    const workspace = document.createElement("dialog");
    workspace.className = "wt-phase200-dialog";
    workspace.setAttribute("aria-labelledby", "wt-phase200-title");
    workspace.innerHTML = `
      <header class="wt-phase200-head"><div><p class="wt-phase200-eyebrow">YOUR WALTAJJII</p><h2 id="wt-phase200-title">Personal workspace</h2><p class="wt-phase200-subtitle">Your pinned destinations and recent workspaces, saved on this device.</p></div><button type="button" class="wt-phase200-close" aria-label="Close personal workspace">×</button></header>
      <section class="wt-phase200-section"><h3>Pinned destinations</h3><div id="wt-phase200-pinned" class="wt-phase200-links"></div></section>
      <section class="wt-phase200-section"><h3>Recently visited</h3><div id="wt-phase200-recent" class="wt-phase200-links"></div></section>
      <section class="wt-phase200-section"><h3>Manage pinned destinations</h3><p class="wt-phase200-help">Select the workspaces you want close at hand.</p><div id="wt-phase200-manager" class="wt-phase200-manager"></div></section>
      <footer class="wt-phase200-footer"><button type="button" class="wt-phase200-reset" id="wt-phase200-clear">Clear recent history</button><span id="wt-phase200-status" role="status" aria-live="polite"></span></footer>`;
    document.body.append(workspace);
    const pinnedBox = workspace.querySelector("#wt-phase200-pinned");
    const recentBox = workspace.querySelector("#wt-phase200-recent");
    const manager = workspace.querySelector("#wt-phase200-manager");
    const status = workspace.querySelector("#wt-phase200-status");
    const linkButton = (entry, hint) => {
      const button = document.createElement("button");
      button.type = "button"; button.className = "wt-phase200-link";
      const title = document.createElement("strong"); title.textContent = entry.label;
      const detail = document.createElement("small"); detail.textContent = hint || entry.href.replace(/^#/, "").replace(/-/g, " ");
      button.append(title, detail);
      button.addEventListener("click", () => { close(); entry.link.click(); });
      return button;
    };
    const render = () => {
      const entries = getEntries();
      const byKey = new Map(entries.map(entry => [entry.key, entry]));
      const pinned = read(PINNED_KEY, []).filter(key => byKey.has(key)).slice(0, 12);
      const recent = read(RECENT_KEY, []).filter(key => byKey.has(key)).slice(0, 8);
      pinnedBox.replaceChildren(); recentBox.replaceChildren(); manager.replaceChildren();
      if (!pinned.length) { const empty = document.createElement("p"); empty.className = "wt-phase200-empty"; empty.textContent = "No pinned destinations yet. Pin a workspace below."; pinnedBox.append(empty); }
      pinned.forEach(key => pinnedBox.append(linkButton(byKey.get(key), "Pinned for quick access")));
      if (!recent.length) { const empty = document.createElement("p"); empty.className = "wt-phase200-empty"; empty.textContent = "Your recently visited workspaces will appear here."; recentBox.append(empty); }
      recent.forEach(key => recentBox.append(linkButton(byKey.get(key), "Recently visited")));
      entries.forEach(entry => {
        const label = document.createElement("label"); label.className = "wt-phase200-check";
        const input = document.createElement("input"); input.type = "checkbox"; input.checked = pinned.includes(entry.key);
        input.addEventListener("change", () => {
          const next = read(PINNED_KEY, []).filter(key => key !== entry.key);
          if (input.checked) next.unshift(entry.key);
          write(PINNED_KEY, next.slice(0, 12)); render();
          status.textContent = "Pinned destinations updated on this device.";
        });
        const text = document.createElement("span"); text.textContent = entry.label;
        label.append(input, text); manager.append(label);
      });
    };
    const close = () => { if (workspace.open && typeof workspace.close === "function") workspace.close(); else workspace.removeAttribute("open"); };
    const open = () => { render(); if (typeof workspace.showModal === "function") workspace.showModal(); else workspace.setAttribute("open", ""); };
    const makeTrigger = (label, className, aria, handler) => {
      const button = document.createElement("button"); button.type = "button"; button.className = className;
      button.textContent = label; button.setAttribute("aria-label", aria); button.addEventListener("click", handler); return button;
    };
    const personalButton = makeTrigger("My workspace", "wt-phase200-trigger", "Open personal workspace with pinned and recent destinations", open);
    const focusButton = makeTrigger("Focus mode", "wt-phase200-trigger wt-phase200-focus-toggle", "Toggle distraction-reduced focus mode", () => setFocus(!document.body.classList.contains("wt-phase200-focus")));
    actions.insertBefore(personalButton, actions.firstChild);
    actions.insertBefore(focusButton, personalButton.nextSibling);
    workspace.querySelector(".wt-phase200-close").addEventListener("click", close);
    workspace.addEventListener("click", event => { if (event.target === workspace) close(); });
    workspace.querySelector("#wt-phase200-clear").addEventListener("click", () => { write(RECENT_KEY, []); render(); status.textContent = "Recent history cleared on this device."; });
    const setFocus = enabled => {
      document.body.classList.toggle("wt-phase200-focus", Boolean(enabled));
      write(FOCUS_KEY, Boolean(enabled));
      focusButton.textContent = enabled ? "Exit focus mode" : "Focus mode";
      focusButton.setAttribute("aria-pressed", String(Boolean(enabled)));
    };
    setFocus(read(FOCUS_KEY, false) === true);
    document.addEventListener("click", event => {
      const link = event.target.closest("a[href^='#']");
      if (!link || link.closest(".wt-phase200-dialog")) return;
      const label = clean(link.getAttribute("aria-label") || link.innerText || link.textContent);
      const href = link.getAttribute("href") || "";
      if (!label || !href) return;
      const key = href + "|" + label.toLocaleLowerCase();
      const entries = getEntries();
      if (!entries.some(entry => entry.key === key)) return;
      const next = [key, ...read(RECENT_KEY, []).filter(item => item !== key)].slice(0, 8);
      write(RECENT_KEY, next);
    }, true);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && workspace.open) close();
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
