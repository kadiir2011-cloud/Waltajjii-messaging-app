/* Phase 233: keyboard shortcuts for the existing conversation controls.
 * Shortcuts are active only outside editable and interactive controls.
 * Message submission, draft storage, uploads, and recording remain owned by existing features.
 */
"use strict";
(() => {
  const READY = "phase233KeyboardNavigationReady";

  const isEditableOrInteractive = target => {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest(
      'input, textarea, select, button, a, summary, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="button"]'
    ));
  };

  const init = () => {
    const root = document.documentElement;
    if (!root || root.dataset[READY] === "true") return;
    const messageInput = document.getElementById("message-input");
    const recipient = document.getElementById("recipient");
    const mediaInput = document.getElementById("media-input");
    if (!messageInput || !recipient || !mediaInput) return;
    root.dataset[READY] = "true";

    const help = document.createElement("details");
    help.className = "wt-phase233-shortcut-help";
    help.id = "wt-phase233-shortcut-help";
    const summary = document.createElement("summary");
    summary.textContent = "⌨ Keyboard shortcuts";
    const description = document.createElement("p");
    description.textContent = "Use these shortcuts when focus is outside a text field or control.";
    const list = document.createElement("ul");
    [
      ["/", "Focus the message composer"],
      ["r", "Focus recipient selection"],
      ["a", "Open the attachment picker"],
      ["?", "Show keyboard shortcut help"]
    ].forEach(([key, label]) => {
      const item = document.createElement("li");
      const keyElement = document.createElement("kbd");
      keyElement.textContent = key;
      item.append(keyElement, document.createTextNode(" — " + label));
      list.append(item);
    });
    help.append(summary, description, list);
    const form = document.getElementById("message-form");
    form.insertAdjacentElement("afterend", help);

    messageInput.setAttribute("aria-keyshortcuts", "/");
    recipient.setAttribute("aria-keyshortcuts", "r");
    mediaInput.setAttribute("aria-keyshortcuts", "a");

    document.addEventListener("keydown", event => {
      if (event.defaultPrevented || event.isComposing || event.repeat ||
          event.altKey || event.ctrlKey || event.metaKey ||
          isEditableOrInteractive(event.target)) return;

      const key = event.key;
      if (key === "/") {
        event.preventDefault();
        messageInput.focus();
      } else if (key.toLowerCase() === "r" && key.length === 1) {
        event.preventDefault();
        recipient.focus();
      } else if (key.toLowerCase() === "a" && key.length === 1) {
        if (mediaInput.disabled) return;
        event.preventDefault();
        mediaInput.click();
      } else if (key === "?") {
        event.preventDefault();
        help.open = true;
        summary.focus();
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
})();
