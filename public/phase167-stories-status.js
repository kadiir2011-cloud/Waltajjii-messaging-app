"use strict";
(() => {
  function initializeStoriesStatusHub() {
    const section = document.getElementById("social-moments");
    const form = document.getElementById("moment-form");
    const host = document.getElementById("moment-list");
    const link = document.querySelector('[data-wt-hub-stories="true"]');
    if (!section || !form || !host || section.dataset.phase167Ready === "true") return;
    section.dataset.phase167Ready = "true";
    const intro = section.querySelector(":scope > .social-muted");
    const toolbar = document.createElement("div");
    toolbar.className = "phase167-stories-toolbar";
    toolbar.setAttribute("aria-label", "Stories and status tools");
    const summary = document.createElement("p");
    summary.className = "phase167-stories-summary";
    summary.setAttribute("role", "status");
    summary.setAttribute("aria-live", "polite");
    summary.setAttribute("aria-atomic", "true");
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "secondary";
    refresh.textContent = "Refresh stories";
    refresh.setAttribute("aria-label", "Refresh active stories");
    refresh.addEventListener("click", () => {
      refresh.disabled = true;
      summary.textContent = "Refreshing active stories…";
      window.dispatchEvent(new CustomEvent("waltajjii:moments-refresh"));
      window.setTimeout(() => { if (refresh.isConnected) refresh.disabled = false; }, 800);
    });
    toolbar.append(summary, refresh);
    if (intro) intro.insertAdjacentElement("afterend", toolbar);
    else form.insertAdjacentElement("beforebegin", toolbar);
    function updateCount() {
      const cards = [...host.querySelectorAll(":scope > .moment-card")];
      const visible = cards.filter(card => !card.hidden).length;
      const empty = host.querySelector(".social-empty");
      if (empty && /No active Moments|Your active Moments/.test(empty.textContent)) {
        summary.textContent = empty.textContent;
      } else {
        summary.textContent = visible + (visible === 1 ? " active story shown" : " active stories shown")
          + (visible !== cards.length ? " · " + (cards.length - visible) + " hidden by filters." : ".");
      }
    }
    new MutationObserver(updateCount).observe(host, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]
    });
    updateCount();
    if (link) {
      link.href = "#social-moments";
      link.addEventListener("click", event => {
        event.preventDefault();
        section.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start"
        });
        const heading = section.querySelector("h3");
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
        link.setAttribute("aria-current", "location");
      });
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeStoriesStatusHub, { once: true });
  } else initializeStoriesStatusHub();
})();