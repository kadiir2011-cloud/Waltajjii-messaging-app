/* Phase 195: accessible navigation and workspace polish. */
"use strict";
(() => {
  const init = () => {
    if (document.documentElement.dataset.phase195Ready) return;
    document.documentElement.dataset.phase195Ready = "true";
    const isMobile = () => window.innerWidth <= 820;
    const ensureScrim = shell => {
      let scrim = shell.querySelector(".wt-ux-scrim");
      if (!scrim) {
        scrim = document.createElement("button");
        scrim.type = "button";
        scrim.className = "wt-ux-scrim";
        scrim.hidden = true;
        scrim.setAttribute("aria-label", "Close navigation");
        shell.appendChild(scrim);
        scrim.addEventListener("click", () => {
          setMenu(false);
          document.getElementById("wt-nav-toggle")?.focus();
        });
      }
      return scrim;
    };
    const setMenu = open => {
      const shell = document.querySelector(".wt-app-shell");
      const toggle = document.getElementById("wt-nav-toggle");
      if (!shell || !toggle) return;
      const visible = Boolean(open && isMobile());
      shell.classList.toggle("wt-sidebar-open", visible);
      toggle.setAttribute("aria-expanded", String(visible));
      toggle.setAttribute("aria-label", visible ? "Close navigation" : "Open navigation");
      const scrim = ensureScrim(shell);
      scrim.hidden = !visible;
      document.body.classList.toggle("wt-ux-menu-open", visible);
      if (visible) document.getElementById("wt-sidebar")?.querySelector("a[href^='#']")?.focus({ preventScroll: true });
    };

    // Delegation survives workspace DOM refreshes after login and section navigation.
    document.addEventListener("click", event => {
      const liveToggle = event.target.closest("#wt-nav-toggle");
      if (liveToggle) {
        // app.js owns the toggle action; mirror its completed state after its
        // target-level handler to avoid double-toggling the drawer.
        setMenu(document.querySelector(".wt-app-shell")?.classList.contains("wt-sidebar-open"));
        return;
      }
      const link = event.target.closest(".wt-sidebar a[href^='#'], .wt-mobile-bottom-nav a[href^='#']");
      if (link && isMobile() && link.closest(".wt-sidebar")) setMenu(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && document.querySelector(".wt-app-shell")?.classList.contains("wt-sidebar-open")) {
        setMenu(false);
        document.getElementById("wt-nav-toggle")?.focus();
      }
    });
    window.addEventListener("resize", () => {
      if (!isMobile()) setMenu(false);
    }, { passive: true });

    const updateActive = () => {
      const hash = window.location.hash || "#wt-home-placeholder";
      document.querySelectorAll(".wt-nav-group a[href^='#'], .wt-mobile-nav-link[href^='#']").forEach(link => {
        if (link.getAttribute("href") === hash) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };
    document.addEventListener("click", event => {
      if (event.target.closest("a[href^='#']")) requestAnimationFrame(updateActive);
    });
    window.addEventListener("hashchange", updateActive);
    updateActive();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
