/* Phase 195: accessible navigation and workspace polish. */
"use strict";
(() => {
  const init = () => {
    const shell = document.querySelector(".wt-app-shell");
    const sidebar = document.getElementById("wt-sidebar");
    const toggle = document.getElementById("wt-nav-toggle");
    const main = document.getElementById("wt-main-content");
    const mobileNav = document.querySelector(".wt-mobile-bottom-nav");
    if (!shell || !sidebar || !toggle || !main || document.documentElement.dataset.phase195Ready) return;
    document.documentElement.dataset.phase195Ready = "true";

    const scrim = document.createElement("button");
    scrim.type = "button";
    scrim.className = "wt-ux-scrim";
    scrim.hidden = true;
    scrim.setAttribute("aria-label", "Close navigation");
    shell.appendChild(scrim);

    const isMobile = () => window.matchMedia("(max-width: 820px)").matches;
    const setMenu = (open) => {
      const visible = Boolean(open && isMobile());
      shell.classList.toggle("wt-sidebar-open", visible);
      toggle.setAttribute("aria-expanded", String(visible));
      toggle.setAttribute("aria-label", visible ? "Close navigation" : "Open navigation");
      scrim.hidden = !visible;
      document.body.classList.toggle("wt-ux-menu-open", visible);
      if (visible) sidebar.querySelector("a[href^='#']")?.focus({ preventScroll: true });
    };
    // The app may rebuild its dashboard shell after login; delegate so the drawer remains wired to the live toggle.\n    document.addEventListener("click", event => {\n      const liveToggle = event.target.closest("#wt-nav-toggle");\n      if (!liveToggle) return;\n      setMenu(!shell.classList.contains("wt-sidebar-open"));\n    }, true);
    scrim.addEventListener("click", () => { setMenu(false); toggle.focus(); });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && shell.classList.contains("wt-sidebar-open")) {
        setMenu(false); toggle.focus();
      }
    });
    sidebar.addEventListener("click", event => {
      if (event.target.closest("a[href^='#']") && isMobile()) setMenu(false);
    });
    window.addEventListener("resize", () => {
      if (!isMobile()) setMenu(false);
    }, { passive: true });

    const links = [...document.querySelectorAll(".wt-nav-group a[href^='#'], .wt-mobile-nav-link[href^='#']")];
    const updateActive = () => {
      const hash = window.location.hash || "#wt-home-placeholder";
      links.forEach(link => {
        if (link.getAttribute("href") === hash) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    document.addEventListener("click", event => {
      const link = event.target.closest("a[href^='#']");
      if (link && links.includes(link)) requestAnimationFrame(updateActive);
    });
    window.addEventListener("hashchange", updateActive);
    updateActive();

    if (mobileNav) {
      mobileNav.addEventListener("click", event => {
        const link = event.target.closest("a[href^='#']");
        if (!link) return;
        setMenu(false);
      });
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
