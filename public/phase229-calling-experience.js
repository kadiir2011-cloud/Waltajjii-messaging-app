/* Phase 229: private, device-local call activity history.
 * Stores call metadata only; never records or uploads audio/video.
 */
"use strict";
(() => {
  const KEY = "waltajjii-phase229-call-history";
  const MAX = 50;
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value.filter(x => x && typeof x === "object").slice(0, MAX) : [];
    } catch { return []; }
  };
  const save = items => {
    try { localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX))); }
    catch { /* Private browsing/storage restrictions must not affect calling. */ }
  };
  const init = () => {
    const panel = document.getElementById("call-panel");
    const status = document.getElementById("call-status");
    if (!panel || !status || panel.dataset.phase229Ready === "true") return;
    panel.dataset.phase229Ready = "true";
    const section = document.createElement("details");
    section.className = "wt-phase229-history";
    section.open = false;
    section.innerHTML = `
      <summary>Recent calls <span class="wt-phase229-summary-count" aria-label="recent call count"></span></summary>
      <div class="wt-phase229-history-body">
        <div class="wt-phase229-history-toolbar">
          <label>Show <select class="wt-phase229-filter" aria-label="Filter call history">
            <option value="all">All calls</option><option value="missed">Missed and rejected</option>
          </select></label>
          <button type="button" class="wt-phase229-clear">Clear history</button>
        </div>
        <p class="wt-phase229-privacy">Call history is saved only in this browser on this device. Audio and video are never stored here.</p>
        <ol class="wt-phase229-list" aria-live="polite"></ol>
        <p class="wt-phase229-empty">No recent calls on this device.</p>
      </div>`;
    panel.append(section);
    const list = section.querySelector(".wt-phase229-list");
    const empty = section.querySelector(".wt-phase229-empty");
    const filter = section.querySelector(".wt-phase229-filter");
    const render = () => {
      const entries = read();
      const shown = entries.filter(item => filter.value === "all" || ["missed", "rejected"].includes(item.outcome));
      list.replaceChildren();
      for (const item of shown) {
        const li = document.createElement("li");
        const heading = document.createElement("strong");
        heading.textContent = item.kind + " · " + item.outcome;
        const time = document.createElement("time");
        time.dateTime = item.at;
        const date = new Date(item.at);
        time.textContent = Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
        li.append(heading, time);
        list.append(li);
      }
      empty.hidden = shown.length > 0;
      section.querySelector(".wt-phase229-summary-count").textContent = "(" + entries.length + ")";
    };
    const record = (kind, outcome) => {
      const items = read();
      items.unshift({ kind, outcome, at: new Date().toISOString() });
      save(items);
      render();
    };
    const actions = [
      ["start-call-button", "Video", "started"],
      ["start-voice-call-button", "Voice", "started"],
      ["accept-call-button", "Incoming", "answered"],
      ["reject-call-button", "Incoming", "rejected"],
      ["end-call-button", "Call", "ended"]
    ];
    for (const [id, kind, outcome] of actions) {
      const button = document.getElementById(id);
      if (button) button.addEventListener("click", () => record(kind, outcome), true);
    }
    section.querySelector(".wt-phase229-clear").addEventListener("click", () => {
      save([]);
      render();
    });
    filter.addEventListener("change", render);
    render();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
})();