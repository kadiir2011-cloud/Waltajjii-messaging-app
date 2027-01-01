"use strict";
(() => {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/service-worker.js", { scope: "/" })
      .catch((error) => console.warn("Waltajjii offline support could not be registered:", error));
  });

  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  if (isStandalone) return;

  let installPrompt = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const banner = document.createElement("aside");
  banner.id = "wt-install-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", "Install Waltajjii");
  banner.style.cssText = "position:fixed;z-index:10000;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:560px;margin:auto;padding:14px 16px;border:1px solid #dce5eb;border-radius:16px;background:#fff;color:#172b3a;box-shadow:0 12px 36px rgba(16,43,67,.2);display:none;gap:12px;align-items:center;font:14px/1.45 system-ui,sans-serif";
  const copy = document.createElement("div");
  copy.style.flex = "1";
  const heading = document.createElement("strong");
  heading.textContent = "Install Waltajjii";
  const detail = document.createElement("div");
  detail.textContent = "Add the app to your home screen for a focused, app-like experience.";
  detail.style.color = "#657887";
  copy.append(heading, detail);
  const action = document.createElement("button");
  action.type = "button";
  action.textContent = isIOS ? "How to install" : "Install";
  action.style.cssText = "min-height:42px;padding:9px 13px;border:0;border-radius:10px;background:#087f78;color:#fff;font:inherit;font-weight:700;white-space:nowrap";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Not now";
  close.setAttribute("aria-label", "Dismiss install suggestion");
  close.style.cssText = "min-height:42px;padding:8px;border:0;background:transparent;color:#526b64;font:inherit";
  banner.append(copy, action, close);
  const show = () => { if (!isStandalone) banner.style.display = "flex"; };
  const hide = () => { banner.style.display = "none"; };
  close.addEventListener("click", hide);
  action.addEventListener("click", async () => {
    if (isIOS) {
      window.alert("To install Waltajjii on iPhone or iPad:\n1. Open this page in Safari.\n2. Tap the Share button.\n3. Choose “Add to Home Screen”.\n4. Tap Add.");
      return;
    }
    if (!installPrompt) {
      window.alert("Use your browser menu and choose “Install app” or “Add to Home screen”.");
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    hide();
  });
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    show();
    action.textContent = "Install";
  });
  window.addEventListener("appinstalled", hide);
  if (isIOS) {
    window.addEventListener("load", () => {
      if (!sessionStorage.getItem("wt-install-dismissed")) show();
    });
  }
  close.addEventListener("click", () => {
    try { sessionStorage.setItem("wt-install-dismissed", "1"); } catch {}
  });
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(banner));
})();
