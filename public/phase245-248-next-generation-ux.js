/* Phases 245–248: responsive, accessible, offline-aware, personalized experience. */
"use strict";
(() => {
  const PREFS = "waltajjii-phase245-248-preferences";
  const defaults = { theme: "system", density: "comfortable", layout: "standard" };
  const read = () => { try { return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS) || "{}") }; } catch { return { ...defaults }; } };
  const write = value => { try { localStorage.setItem(PREFS, JSON.stringify(value)); return true; } catch { return false; } };
  const $ = (selector, root = document) => root.querySelector(selector);
  const init = () => {
    if (document.documentElement.dataset.phase245Ready === "true") return;
    const actions = $(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase245Ready = "true";
    const main = $("main") || $(".wt-dashboard-main") || $(".wt-main-content") || $("#chat-panel");
    if (main && !main.id) main.id = "wt-main-content";
    if (main && !main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    if (main && !$(".wt-skip-link")) {
      const skip = document.createElement("a");
      skip.className = "wt-skip-link"; skip.href = "#" + main.id; skip.textContent = "Skip to main content";
      document.body.prepend(skip);
    }
    if (!$("[data-wt-global-status]")) {
      const live = document.createElement("div");
      live.dataset.wtGlobalStatus = "true"; live.className = "wt-global-status";
      live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); live.setAttribute("aria-atomic", "true");
      live.hidden = true; document.body.append(live);
    }
    const prefs = read();
    const apply = () => {
      document.documentElement.dataset.wtWorkspaceTheme = prefs.theme;
      document.documentElement.dataset.wtWorkspaceDensity = prefs.density;
      document.documentElement.dataset.wtWorkspaceLayout = prefs.layout;
      document.documentElement.style.colorScheme = prefs.theme === "system" ? "normal" : prefs.theme;
    };
    apply();
    const dialog = document.createElement("dialog");
    dialog.className = "wt-phase245-dialog"; dialog.setAttribute("aria-labelledby", "wt-phase245-title");
    dialog.innerHTML = '<header class="wt-phase245-head"><div><p class="wt-phase245-eyebrow">YOUR WALTAJJII</p><h2 id="wt-phase245-title">Workspace appearance</h2><p>Choose how your workspace looks and feels. These settings stay on this device.</p></div><button type="button" class="wt-phase245-close" aria-label="Close workspace appearance">×</button></header><form class="wt-phase245-form"><fieldset><legend>Theme</legend><label><input type="radio" name="wt245-theme" value="system"> System</label><label><input type="radio" name="wt245-theme" value="light"> Light</label><label><input type="radio" name="wt245-theme" value="dark"> Dark</label></fieldset><fieldset><legend>Information density</legend><label><input type="radio" name="wt245-density" value="comfortable"> Comfortable</label><label><input type="radio" name="wt245-density" value="compact"> Compact</label></fieldset><fieldset><legend>Workspace width</legend><label><input type="radio" name="wt245-layout" value="standard"> Standard</label><label><input type="radio" name="wt245-layout" value="wide"> Wide</label></fieldset></form><footer class="wt-phase245-foot"><span class="wt-phase245-status" role="status" aria-live="polite"></span><button type="button" class="wt-phase245-reset">Restore defaults</button><button type="button" class="wt-phase245-done">Done</button></footer>';
    document.body.append(dialog);
    const sync = () => {
      dialog.querySelectorAll('input[name="wt245-theme"]').forEach(el => { el.checked = el.value === prefs.theme; });
      dialog.querySelectorAll('input[name="wt245-density"]').forEach(el => { el.checked = el.value === prefs.density; });
      dialog.querySelectorAll('input[name="wt245-layout"]').forEach(el => { el.checked = el.value === prefs.layout; });
    };
    const save = () => {
      apply();
      const ok = write(prefs);
      $(".wt-phase245-status", dialog).textContent = ok ? "Workspace preferences saved on this device." : "Browser storage is unavailable; changes may not persist.";
    };
    const trigger = document.createElement("button");
    trigger.type = "button"; trigger.className = "wt-phase245-trigger"; trigger.textContent = "Appearance";
    trigger.setAttribute("aria-haspopup", "dialog"); trigger.setAttribute("aria-label", "Customize workspace theme, density and layout");
    actions.append(trigger);
    const open = () => { sync(); if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", ""); };
    const close = () => { if (typeof dialog.close === "function" && dialog.open) dialog.close(); else dialog.removeAttribute("open"); };
    trigger.addEventListener("click", open);
    $(".wt-phase245-close", dialog).addEventListener("click", close);
    $(".wt-phase245-done", dialog).addEventListener("click", close);
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    for (const [name, key] of [["wt245-theme","theme"],["wt245-density","density"],["wt245-layout","layout"]]) {
      dialog.querySelectorAll('input[name="' + name + '"]').forEach(el => el.addEventListener("change", () => { prefs[key] = el.value; save(); }));
    }
    $(".wt-phase245-reset", dialog).addEventListener("click", () => { Object.assign(prefs, defaults); sync(); save(); });
    const live = $("[data-wt-global-status]");
    const updateConnection = () => {
      live.hidden = false;
      live.textContent = navigator.onLine
        ? "Connection restored. Reconnect to refresh messages and live services."
        : "You are offline. Saved workspace preferences and supported local tools remain available; messaging, calls and live services need a connection.";
      live.dataset.state = navigator.onLine ? "online" : "offline";
    };
    window.addEventListener("offline", updateConnection);
    window.addEventListener("online", updateConnection);
    if (!navigator.onLine) updateConnection();
    document.addEventListener("keydown", event => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "w" && !event.repeat) {
        event.preventDefault(); if (!dialog.open) open();
      }
    });
    if ("serviceWorker" in navigator && location.protocol === "https:" && !window.__wtPhase247WorkerRegistered) {
      window.__wtPhase247WorkerRegistered = true;
      window.addEventListener("load", () => navigator.serviceWorker.register("/service-worker.js").catch(() => {
        live.hidden = false; live.textContent = "Offline app-shell support could not be enabled in this browser.";
      }), { once: true });
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();