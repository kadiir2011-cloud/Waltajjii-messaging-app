/* Phase 231: keep the reader's place and make incoming conversation activity easy to reach.
 * This observes rendered message nodes only; it never reads, changes, or transmits message content.
 */
"use strict";
(() => {
  const READY = "phase231SmartReadingReady";
  const init = () => {
    const messages = document.getElementById("messages");
    if (!messages || !messages.parentNode || document.documentElement.dataset[READY] === "true") return;
    document.documentElement.dataset[READY] = "true";

    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "wt-phase231-new-messages";
    jump.hidden = true;
    jump.setAttribute("aria-live", "polite");
    jump.setAttribute("aria-label", "Jump to the latest messages");
    jump.textContent = "↓ New messages";
    messages.parentNode.insertBefore(jump, messages);

    let pending = 0;
    const threshold = 72;
    const atBottom = () => messages.scrollHeight - messages.scrollTop - messages.clientHeight <= threshold;
    const render = () => {
      jump.hidden = pending === 0;
      jump.textContent = pending > 0
        ? "↓ " + pending + " new " + (pending === 1 ? "message" : "messages")
        : "↓ New messages";
    };
    const clear = () => { pending = 0; render(); };
    const scrollLatest = () => {
      messages.scrollTo({
        top: messages.scrollHeight,
        behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
      });
      clear();
    };

    messages.addEventListener("scroll", () => {
      if (atBottom()) clear();
    }, { passive: true });
    jump.addEventListener("click", scrollLatest);

    const observer = new MutationObserver(records => {
      let added = 0;
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === 1 && (node.matches(".message") || node.querySelector?.(".message"))) {
            if (node.matches(".message")) added++;
            else added += node.querySelectorAll(".message").length;
          }
        }
      }
      if (!added) return;
      if (atBottom()) {
        messages.scrollTo({ top: messages.scrollHeight, behavior: "auto" });
        clear();
      } else {
        pending += added;
        render();
      }
    });
    observer.observe(messages, { childList: true });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
})();
