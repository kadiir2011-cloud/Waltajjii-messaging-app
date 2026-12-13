"use strict";

(() => {
  const messageIds = new Set([
    "wt-communication-section",
    "status",
    "messages",
    "wt-saved-messages-panel",
    "wt-draft-status",
    "message-form"
  ]);

  function initCompactWorkspace() {
    const main = document.getElementById("wt-main-content");
    const sidebar = document.getElementById("wt-sidebar");
    const home = document.getElementById("wt-home-placeholder");
    if (!main || !sidebar || !home) return;

    const topbar = main.querySelector(":scope > .wt-dashboard-topbar");
    const messageRow = main.querySelector(":scope > .row");

    const style = document.createElement("style");
    style.id = "wt-phase150-workspace-style";
    style.textContent = `
      #wt-main-content > [hidden],
      #wt-home-placeholder [hidden] { display: none !important; }
      #wt-home-placeholder.wt-workspace-home-compact > :not(#wt-dashboard-quick-panel) {
        display: none !important;
      }
      #wt-main-content > .wt-dashboard-topbar { display: flex; }
    `;
    document.head.append(style);

    function rootFor(target) {
      let node = target;
      while (node && node.parentElement !== main) node = node.parentElement;
      return node && node.parentElement === main ? node : null;
    }

    const messageForm = document.getElementById("message-form");
    const messageRoot = messageForm ? rootFor(messageForm) : null;

    function showWorkspace(target, isInitial = false) {
      const root = target === home || home.contains(target) ? home : rootFor(target);
      if (!root) return;

      for (const child of main.children) {
        if (child.classList.contains("wt-content-section")) {
          child.classList.toggle("wt-section-active", child === root || (isInitial && child === messageRoot));
        }
        const keep = child === topbar ||
          (isInitial && (child === home || child === messageRow || child === messageRoot || messageIds.has(child.id))) ||
          child === root ||
          (root === messageRoot) ||
          (root.id === "wt-communication-section" && messageIds.has(child.id));
        child.hidden = !keep;
      }

      if (root === home) {
        const compact = target.id === "wt-dashboard-quick-panel" || isInitial;
        home.classList.toggle("wt-workspace-home-compact", compact);
        if (compact) {
          for (const child of home.children) child.hidden = child.id !== "wt-dashboard-quick-panel";
        } else {
          for (const child of home.children) child.hidden = false;
        }
      } else {
        home.classList.add("wt-workspace-home-compact");
        for (const child of home.children) child.hidden = child.id !== "wt-dashboard-quick-panel";
        const nestedPanels = root.querySelectorAll(":scope > section, :scope > .personalization-panel, :scope > .group-panel, :scope > .social-panel");
        for (const panel of nestedPanels) {
          panel.hidden = !(panel === target || panel.contains(target) || target.contains(panel));
        }
      }
    }

    showWorkspace(home, true);

    function handleNavigation(event) {
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href.length < 2) return;
      let target;
      try { target = document.getElementById(decodeURIComponent(href.slice(1))); } catch { return; }
      if (!target || !main.contains(target)) return;
      showWorkspace(target);
    }

    document.addEventListener("click", handleNavigation, true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCompactWorkspace, { once: true });
  } else {
    initCompactWorkspace();
  }
})();
