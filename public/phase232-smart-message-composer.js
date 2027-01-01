/* Phase 232: accessible character guidance for the existing direct-message composer.
 * Does not intercept submission, alter message payloads, or duplicate Phase 135 draft recovery.
 */
"use strict";
(() => {
  const READY = "phase232ComposerReady";
  const init = () => {
    const input = document.getElementById("message-input");
    const form = document.getElementById("message-form");
    if (!input || !form || input.form !== form || input.dataset[READY] === "true") return;
    input.dataset[READY] = "true";

    const limit = Number(input.maxLength) > 0 ? Number(input.maxLength) : 2000;
    const meter = document.createElement("div");
    meter.className = "wt-phase232-composer-meter";
    meter.dataset.state = "normal";
    meter.setAttribute("role", "group");
    meter.setAttribute("aria-label", "Message length");
    meter.innerHTML = '<span class="wt-phase232-composer-track" role="progressbar" aria-label="Message length used" aria-valuemin="0" aria-valuemax="100"><span class="wt-phase232-composer-fill"></span></span><output aria-live="off"></output>';
    form.insertAdjacentElement("afterend", meter);
    const output = meter.querySelector("output");
    const fill = meter.querySelector(".wt-phase232-composer-fill");
    const update = () => {
      const length = Array.from(input.value).length;
      const percent = Math.min(100, Math.round(length / limit * 100));
      const remaining = Math.max(0, limit - length);
      output.textContent = length + " / " + limit;
      fill.style.width = percent + "%";
      meter.querySelector("[role=progressbar]").setAttribute("aria-valuenow", String(percent));
      meter.dataset.state = remaining === 0 ? "limit" : remaining <= Math.max(50, Math.ceil(limit * .05)) ? "warning" : "normal";
      meter.title = remaining + " characters remaining";
    };
    input.addEventListener("input", update);
    input.addEventListener("change", update);
    update();
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
})();
