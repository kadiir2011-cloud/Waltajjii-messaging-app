(() => {
  "use strict";
  const STYLE_ID = "wt-phase116-message-status-style";
  const styles = ".wt-message-receipt[data-wt-status]{display:inline-flex!important;align-items:center;gap:5px;width:fit-content;margin:7px 0 0 auto!important;padding:3px 8px;border:1px solid var(--wt-status-border,rgba(100,116,139,.22));border-radius:999px;background:var(--wt-status-bg,rgba(100,116,139,.09));color:var(--wt-status-fg,#64748b)!important;font-size:.72rem!important;font-weight:650;line-height:1.35;letter-spacing:.01em}" +
    ".wt-message-receipt[data-wt-status=read]{--wt-status-bg:rgba(13,148,136,.12);--wt-status-border:rgba(13,148,136,.28);--wt-status-fg:#0f766e}" +
    ".wt-message-receipt[data-wt-status=delivered]{--wt-status-bg:rgba(59,130,246,.10);--wt-status-border:rgba(59,130,246,.24);--wt-status-fg:#2563eb}" +
    ".wt-message-receipt[data-wt-status=sent]{--wt-status-bg:rgba(100,116,139,.09);--wt-status-border:rgba(100,116,139,.2);--wt-status-fg:#64748b}" +
    ".group-message-receipts[data-wt-enhanced=true]{display:block;margin-top:7px;padding:5px 8px;border-left:3px solid #0d9488;border-radius:5px;background:rgba(13,148,136,.08);color:inherit;font-size:.76rem;line-height:1.45}" +
    "@media(prefers-reduced-motion:no-preference){.wt-message-receipt[data-wt-status]{transition:background-color .18s ease,border-color .18s ease}}";

  function installStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = styles;
    (document.head || document.documentElement).appendChild(style);
  }

  function formatTime(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
  }

  function enhanceDirectReceipt(node) {
    if (node.dataset.wtEnhanced === "true") return;
    const raw = String(node.textContent || "").trim();
    const state = /read/i.test(raw) ? "read" : /delivered/i.test(raw) ? "delivered" : /sent/i.test(raw) ? "sent" : "";
    if (!state) return;
    const originalTitle = node.getAttribute("title") || "";
    const timeValue = originalTitle.replace(/^(Read|Delivered) at\\s*/i, "");
    const time = state === "sent" ? "" : formatTime(timeValue);
    const icon = state === "read" || state === "delivered" ? "✓✓" : "✓";
    const label = state === "read" ? "Read" : state === "delivered" ? "Delivered" : "Sent";
    node.textContent = icon + " " + label + (time ? " · " + time : "");
    node.dataset.wtStatus = state;
    node.dataset.wtEnhanced = "true";
    node.setAttribute("role", "status");
    node.setAttribute("aria-label", label + (time ? " at " + time : ""));
    node.title = label + (time ? " at " + time : "");
  }

  function enhanceGroupReceipt(node) {
    if (node.dataset.wtEnhanced === "true") return;
    const raw = String(node.textContent || "").trim();
    const match = raw.match(/Delivered\\s+(\\d+)\\s*\\/\\s*(\\d+)/i);
    if (!match) return;
    const delivered = Number(match[1]);
    const total = Number(match[2]);
    const readPart = raw.match(/Read:\\s*(.*)$/i);
    const readNames = readPart && readPart[1].trim()
      ? readPart[1].split(",").map(name => name.trim()).filter(Boolean)
      : [];
    const readCount = readNames.length;
    const summary = "✓ " + delivered + "/" + total + " delivered · ✓✓ " + readCount + "/" + total + " read";
    node.textContent = summary;
    node.dataset.wtEnhanced = "true";
    node.setAttribute("role", "status");
    node.setAttribute("aria-label", summary);
    node.title = readNames.length ? "Read by: " + readNames.join(", ") : "No group members have read this message yet.";
  }

  function enhance(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 9)) return;
    if (root.matches && root.matches(".wt-message-receipt")) enhanceDirectReceipt(root);
    if (root.matches && root.matches(".group-message-receipts")) enhanceGroupReceipt(root);
    if (root.querySelectorAll) {
      root.querySelectorAll(".wt-message-receipt").forEach(enhanceDirectReceipt);
      root.querySelectorAll(".group-message-receipts").forEach(enhanceGroupReceipt);
    }
  }

  function start() {
    installStyles();
    enhance(document);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        record.addedNodes.forEach(node => { if (node.nodeType === 1) enhance(node); });
      }
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
