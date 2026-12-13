/* Phase 153: match the full My Account menu in the approved visual mockup. */
(() => {
  "use strict";

  function initMyAccountMenu() {
    const trigger = document.querySelector(".wt-dashboard-account");
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    const accountSection = document.getElementById("wt-account-section");
    const profilePanel = document.getElementById("profile-panel");
    const personalizationPanel = document.getElementById("personalization-panel");
    const logoutButton = document.getElementById("logout-button");
    if (!trigger || !actions || !accountSection || !profilePanel || !personalizationPanel || trigger.dataset.phase153Ready) return;
    trigger.dataset.phase153Ready = "true";
    trigger.setAttribute("role", "button");
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "Open My Account settings");
    trigger.innerHTML = '<span class="wt-account-trigger-avatar" aria-hidden="true">●</span><span class="wt-account-trigger-caret" aria-hidden="true">⌄</span>';

    const style = document.createElement("style");
    style.id = "wt-phase153-account-styles";
    style.textContent = `
      .wt-account-menu-wrap{position:relative;display:flex;align-items:center}
      .wt-dashboard-account{display:flex;align-items:center;justify-content:center;gap:7px;width:auto;min-width:54px;height:48px;padding:3px 8px;border:1px solid #dce6f2;border-radius:999px;background:#fff;color:#17365d;cursor:pointer}
      .wt-account-trigger-avatar{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;overflow:hidden;background:#d9e9f3;color:#176b68;font-size:1.05rem;font-weight:800}
      .wt-account-trigger-avatar img{width:100%;height:100%;object-fit:cover}
      .wt-account-trigger-caret{font-size:1.1rem;line-height:1}
      .wt-account-menu{position:absolute;z-index:250;top:calc(100% + 10px);right:0;width:min(458px,calc(100vw - 24px));max-height:min(86vh,820px);overflow:auto;padding:12px 16px 10px;border:1px solid #dce5eb;border-radius:20px;background:#fff;color:#101d3c;box-shadow:0 18px 55px rgba(16,43,67,.22)}
      .wt-account-menu[hidden]{display:none}
      .wt-account-menu-head{display:flex;align-items:center;gap:16px;padding:5px 5px 16px;border-bottom:1px solid #dce5eb;margin-bottom:9px}
      .wt-account-menu-avatar{width:76px;height:76px;flex:none;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#d9e9f3;color:#176b68;font-size:1.5rem;font-weight:800}
      .wt-account-menu-avatar img{width:100%;height:100%;object-fit:cover}
      .wt-account-menu-head-copy{display:block;min-width:0;flex:1}
      .wt-account-menu-head strong{display:block;font-size:1.35rem;line-height:1.25;font-weight:800;color:#101d3c}
      .wt-account-menu-head small{display:block;margin-top:4px;color:#46546a;font-size:1rem;line-height:1.35}
      .wt-account-menu-collapse{font-size:1.25rem;color:#101d3c}
      .wt-account-menu-item{display:flex;align-items:center;gap:14px;width:100%;min-height:68px;padding:8px 10px;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;text-decoration:none;box-shadow:none;cursor:pointer}
      .wt-account-menu-item:hover,.wt-account-menu-item:focus-visible{background:#f1f6fb;transform:none}
      .wt-account-menu-icon{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:11px;background:transparent;color:#15517c;font-size:1.55rem;line-height:1}
      .wt-account-menu-item[data-account-target="privacy"] .wt-account-menu-icon{color:#08a05a}
      .wt-account-menu-item[data-account-target="language"] .wt-account-menu-icon,.wt-account-menu-item[data-account-target="accessibility"] .wt-account-menu-icon{color:#0874d7}
      .wt-account-menu-item[data-account-target="help"] .wt-account-menu-icon{color:#0874d7}
      .wt-account-menu-copy{display:block;min-width:0;flex:1}
      .wt-account-menu-copy strong{display:block;font-size:1.02rem;line-height:1.25;font-weight:750;color:#101d3c}
      .wt-account-menu-copy small{display:block;margin-top:2px;color:#46546a;font-size:.88rem;font-weight:400;line-height:1.32}
      .wt-account-menu-arrow{color:#44516a;font-size:1.5rem;line-height:1}
      .wt-account-menu-divider{height:1px;margin:6px 3px;background:#dce5eb}
      .wt-account-menu-item.is-danger{color:#c62828}
      .wt-account-menu-item.is-danger .wt-account-menu-icon,.wt-account-menu-item.is-danger .wt-account-menu-copy strong,.wt-account-menu-item.is-danger .wt-account-menu-copy small{color:#c62828}
      .wt-account-utility-panel{margin:16px 0;padding:18px;border:1px solid var(--wt-line,#dce5eb);border-radius:15px;background:var(--wt-panel,#fff);color:var(--wt-ink,#172b3a)}
      .wt-account-utility-panel h3{margin:0 0 8px}
      .wt-account-utility-panel label{display:block;margin:12px 0}
      .wt-account-utility-panel select{max-width:220px}
      body.wt-accessibility-large{font-size:1.12em}
      body.wt-accessibility-contrast{filter:contrast(1.16)}
      body.wt-accessibility-reduced-motion *,body.wt-accessibility-reduced-motion *::before,body.wt-accessibility-reduced-motion *::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
      body[data-wt-theme="dark"] .wt-account-menu{background:#17232d;color:#e6edf3;border-color:#344653}
      body[data-wt-theme="dark"] .wt-account-menu-head{border-color:#344653}
      body[data-wt-theme="dark"] .wt-account-menu-head strong,body[data-wt-theme="dark"] .wt-account-menu-collapse,body[data-wt-theme="dark"] .wt-account-menu-copy strong{color:#f1f5f9}
      body[data-wt-theme="dark"] .wt-account-menu-head small,body[data-wt-theme="dark"] .wt-account-menu-copy small{color:#b8c6d1}
      body[data-wt-theme="dark"] .wt-account-menu-divider{background:#344653}
      body[data-wt-theme="dark"] .wt-account-menu-item:hover,body[data-wt-theme="dark"] .wt-account-menu-item:focus-visible{background:#243744}
      body[data-wt-theme="dark"] .wt-account-menu-icon{color:#9dcdf3}
      body[data-wt-theme="dark"] .wt-account-menu-item[data-account-target="privacy"] .wt-account-menu-icon{color:#53d69a}
      body[data-wt-theme="dark"] .wt-account-menu-item.is-danger .wt-account-menu-icon,body[data-wt-theme="dark"] .wt-account-menu-item.is-danger .wt-account-menu-copy strong,body[data-wt-theme="dark"] .wt-account-menu-item.is-danger .wt-account-menu-copy small{color:#ff8b8b}
      @media(max-width:560px){.wt-account-menu{position:fixed;top:68px;right:12px;width:min(458px,calc(100vw - 24px));max-height:calc(100dvh - 84px);padding:10px 12px}.wt-account-menu-avatar{width:60px;height:60px}.wt-account-menu-head strong{font-size:1.18rem}.wt-account-menu-item{min-height:62px}}
    `;
    document.head.append(style);

    const wrap = document.createElement("div");
    wrap.className = "wt-account-menu-wrap";
    trigger.parentNode.insertBefore(wrap, trigger);
    wrap.append(trigger);

    const menu = document.createElement("div");
    menu.className = "wt-account-menu";
    menu.id = "wt-my-account-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "My Account");
    menu.hidden = true;
    menu.innerHTML = `
      <div class="wt-account-menu-head">
        <span class="wt-account-menu-avatar" data-account-avatar>W</span>
        <span class="wt-account-menu-head-copy"><strong>My Account</strong><small>Profile and personal preferences</small></span>
        <span class="wt-account-menu-collapse" aria-hidden="true">⌄</span>
      </div>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="profile"><span class="wt-account-menu-icon" aria-hidden="true">♙</span><span class="wt-account-menu-copy"><strong>My Profile</strong><small>Name, username, photo and bio</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="appearance"><span class="wt-account-menu-icon" aria-hidden="true">●</span><span class="wt-account-menu-copy"><strong>Appearance</strong><small>Light, dark and system themes; accent and background</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="notifications"><span class="wt-account-menu-icon" aria-hidden="true">♟</span><span class="wt-account-menu-copy"><strong>Notifications</strong><small>Messages, groups and sound preferences</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="privacy"><span class="wt-account-menu-icon" aria-hidden="true">◆</span><span class="wt-account-menu-copy"><strong>Privacy &amp; Security</strong><small>Online visibility, read receipts, password and sessions</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="language"><span class="wt-account-menu-icon" aria-hidden="true">◎</span><span class="wt-account-menu-copy"><strong>Language</strong><small>Choose your preferred display language</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="accessibility"><span class="wt-account-menu-icon" aria-hidden="true">⚝</span><span class="wt-account-menu-copy"><strong>Accessibility</strong><small>Text size, contrast and reduced motion</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="preferences"><span class="wt-account-menu-icon" aria-hidden="true">☷</span><span class="wt-account-menu-copy"><strong>Preferences</strong><small>Chat, media, storage and default settings</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="help"><span class="wt-account-menu-icon" aria-hidden="true">?</span><span class="wt-account-menu-copy"><strong>Help &amp; Support</strong><small>Help, feedback and contact information</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <div class="wt-account-menu-divider"></div>
      <button class="wt-account-menu-item is-danger" type="button" role="menuitem" data-account-target="logout"><span class="wt-account-menu-icon" aria-hidden="true">⇥</span><span class="wt-account-menu-copy"><strong>Log Out</strong><small>Safely sign out</small></span></button>
    `;
    wrap.append(menu);
    const avatarSlot = menu.querySelector("[data-account-avatar]");
    const triggerAvatar = trigger.querySelector(".wt-account-trigger-avatar");

    function syncIdentity() {
      const source = document.getElementById("wt-sidebar-avatar");
      const name = document.getElementById("wt-sidebar-username");
      const label = name && name.textContent.trim();
      if (source && source.getAttribute("src") && !source.hidden) {
        const image = document.createElement("img");
        image.src = source.src;
        image.alt = "";
        triggerAvatar.replaceChildren(image.cloneNode());
        avatarSlot.replaceChildren(image);
      } else {
        const initial = (label || "W").slice(0,1).toUpperCase();
        triggerAvatar.textContent = initial;
        avatarSlot.textContent = initial;
      }
    }
    syncIdentity();
    const identitySource = document.getElementById("wt-sidebar-username");
    const avatarSource = document.getElementById("wt-sidebar-avatar");
    if (identitySource) new MutationObserver(syncIdentity).observe(identitySource,{childList:true,subtree:true,characterData:true});
    if (avatarSource) new MutationObserver(syncIdentity).observe(avatarSource,{attributes:true,attributeFilter:["src","hidden"]});

    let utilityPanel = document.getElementById("wt-account-utility-panel");
    if (!utilityPanel) {
      utilityPanel = document.createElement("section");
      utilityPanel.id = "wt-account-utility-panel";
      utilityPanel.className = "wt-account-utility-panel wt-subsection-hidden";
      utilityPanel.setAttribute("aria-live","polite");
      accountSection.append(utilityPanel);
    }

    function showAccountWorkspace(panel) {
      const home = document.getElementById("wt-home-placeholder");
      if (home) home.hidden = true;
      document.querySelectorAll(".wt-content-section").forEach(section => section.classList.remove("wt-section-active"));
      accountSection.classList.add("wt-section-active");
      profilePanel.classList.add("wt-subsection-hidden");
      personalizationPanel.classList.add("wt-subsection-hidden");
      utilityPanel.classList.add("wt-subsection-hidden");
      if (panel) panel.classList.remove("wt-subsection-hidden");
    }

    function applyAccessibility() {
      let settings = {};
      try { settings = JSON.parse(localStorage.getItem("wt-accessibility-settings") || "{}"); } catch (_) {}
      document.body.classList.toggle("wt-accessibility-large",settings.largeText === true);
      document.body.classList.toggle("wt-accessibility-contrast",settings.highContrast === true);
      document.body.classList.toggle("wt-accessibility-reduced-motion",settings.reduceMotion === true);
      const large = utilityPanel.querySelector("#wt-accessibility-large");
      const contrast = utilityPanel.querySelector("#wt-accessibility-contrast");
      const motion = utilityPanel.querySelector("#wt-accessibility-motion");
      if (large) large.checked = settings.largeText === true;
      if (contrast) contrast.checked = settings.highContrast === true;
      if (motion) motion.checked = settings.reduceMotion === true;
    }

    function openAccessibility() {
      utilityPanel.innerHTML = '<h3>Accessibility</h3><p class="profile-help">These accessibility options are saved only in this browser.</p><label><input type="checkbox" id="wt-accessibility-large"> Larger text</label><label><input type="checkbox" id="wt-accessibility-contrast"> Higher contrast</label><label><input type="checkbox" id="wt-accessibility-motion"> Reduce motion</label><p id="wt-accessibility-status" class="profile-help" role="status">Changes apply immediately on this device.</p>';
      showAccountWorkspace(utilityPanel);
      applyAccessibility();
      utilityPanel.querySelectorAll("input").forEach(input => input.addEventListener("change",() => {
        const settings = {
          largeText:utilityPanel.querySelector("#wt-accessibility-large").checked,
          highContrast:utilityPanel.querySelector("#wt-accessibility-contrast").checked,
          reduceMotion:utilityPanel.querySelector("#wt-accessibility-motion").checked
        };
        try { localStorage.setItem("wt-accessibility-settings",JSON.stringify(settings)); } catch (_) {}
        applyAccessibility();
      }));
      utilityPanel.scrollIntoView({behavior:"smooth",block:"start"});
    }

    function openHelp() {
      utilityPanel.innerHTML = '<h3>Help &amp; Support</h3><p>Help, feedback and contact information are not configured in this version of Waltajjii yet.</p><p class="profile-help">No support address or external contact has been published here. Existing messaging and account features remain available from the dashboard.</p>';
      showAccountWorkspace(utilityPanel);
      utilityPanel.scrollIntoView({behavior:"smooth",block:"start"});
    }

    function closeMenu(focusTrigger) {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded","false");
      if (focusTrigger) trigger.focus();
    }
    function openMenu() {
      menu.hidden = false;
      trigger.setAttribute("aria-expanded","true");
      const first = menu.querySelector('[role="menuitem"]');
      if (first) first.focus();
    }
    trigger.addEventListener("click",event => {
      event.preventDefault();
      if (menu.hidden) openMenu(); else closeMenu(false);
    });
    menu.addEventListener("click",event => {
      const item = event.target.closest("[data-account-target]");
      if (!item) return;
      const target = item.dataset.accountTarget;
      closeMenu(false);
      if (target === "logout") {
        if (logoutButton) logoutButton.click();
        return;
      }
      if (target === "accessibility") { openAccessibility(); return; }
      if (target === "help") { openHelp(); return; }
      if (target === "profile") {
        showAccountWorkspace(profilePanel);
        profilePanel.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "privacy") {
        showAccountWorkspace(profilePanel);
        const security = document.getElementById("account-security-panel");
        if (security) {
          const details = security.closest("details");
          if (details) details.open = true;
          security.scrollIntoView({behavior:"smooth",block:"start"});
        } else profilePanel.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "appearance" || target === "preferences") {
        showAccountWorkspace(personalizationPanel);
        personalizationPanel.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "notifications") {
        showAccountWorkspace(personalizationPanel);
        const destination = document.getElementById("wt-notification-preferences") || personalizationPanel;
        destination.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "language") {
        const select = document.getElementById("language-select");
        if (select) {
          select.scrollIntoView({behavior:"smooth",block:"center"});
          select.focus({preventScroll:true});
        }
      }
    });
    document.addEventListener("click",event => {
      if (!wrap.contains(event.target)) closeMenu(false);
    });
    document.addEventListener("keydown",event => {
      if (event.key === "Escape" && !menu.hidden) closeMenu(true);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",initMyAccountMenu,{once:true});
  else initMyAccountMenu();
})();
