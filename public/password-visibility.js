(() => {
  "use strict";

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-toggle-password]");
    if (!toggle) return;

    const inputId = toggle.getAttribute("data-toggle-password");
    const input = inputId ? document.getElementById(inputId) : null;
    if (!input || !("type" in input)) return;

    const shouldReveal = input.type === "password";
    input.type = shouldReveal ? "text" : "password";
    toggle.textContent = shouldReveal ? "Hide" : "Show";
    toggle.setAttribute("aria-label", shouldReveal ? "Hide password" : "Show password");
    toggle.setAttribute("aria-pressed", String(shouldReveal));
  });
})();
