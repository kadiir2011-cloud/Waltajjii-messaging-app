/* Phase 203: clear browser connectivity feedback without changing messaging transport. */
"use strict";
(() => {
  const init = () => {
    if (document.documentElement.dataset.phase203Ready === "true") return;
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase203Ready = "true";

    const wrap = document.createElement("div");
    wrap.className = "wt-phase203-wrap";
    const indicator = document.createElement("button");
    indicator.type = "button";
    indicator.className = "wt-phase203-indicator";
    indicator.setAttribute("aria-haspopup", "dialog");
    indicator.setAttribute("aria-label", "Connection information");
    const dot = document.createElement("span");
    dot.className = "wt-phase203-dot";
    dot.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "wt-phase203-label";
    indicator.append(dot, label);
    wrap.append(indicator);
    actions.prepend(wrap);

    const dialog = document.createElement("dialog");
    dialog.className = "wt-phase203-dialog";
    dialog.setAttribute("aria-labelledby", "wt-phase203-title");
    dialog.innerHTML = `
      <header class="wt-phase203-head">
        <div><p class="wt-phase203-eyebrow">WALTAJJII STATUS</p><h2 id="wt-phase203-title">Connection information</h2></div>
        <button type="button" class="wt-phase203-close" aria-label="Close connection information">×</button>
      </header>
      <section class="wt-phase203-content">
        <p class="wt-phase203-state" role="status" aria-live="polite"></p>
        <p class="wt-phase203-explainer"></p>
        <ul><li>Messages and calls need an internet connection.</li><li>If you were sending a message when the connection dropped, check the conversation before trying again.</li><li>Browser connection status does not guarantee that every Waltajjii service is reachable.</li></ul>
      </section>
      <footer class="wt-phase203-foot"><button type="button" class="wt-phase203-done">Close</button></footer>`;
    document.body.append(dialog);
    const state = dialog.querySelector(".wt-phase203-state");
    const explainer = dialog.querySelector(".wt-phase203-explainer");

    const update = () => {
      const online = navigator.onLine !== false;
      wrap.dataset.state = online ? "online" : "offline";
      indicator.setAttribute("aria-label", online ? "Browser reports online. Open connection information." : "Browser reports offline. Open connection information.");
      label.textContent = online ? "Browser online" : "Offline";
      state.textContent = online ? "Your browser reports an internet connection." : "Your browser reports that it is offline.";
      explainer.textContent = online
        ? "If messages or calls are still unavailable, wait briefly and check again. Realtime connections may need a moment to recover."
        : "Reconnect your device to the internet. Waltajjii does not queue unsent messages for offline delivery.";
    };
    indicator.addEventListener("click", () => { update(); dialog.showModal(); });
    dialog.querySelector(".wt-phase203-close").addEventListener("click", () => dialog.close());
    dialog.querySelector(".wt-phase203-done").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) update(); });
    update();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
