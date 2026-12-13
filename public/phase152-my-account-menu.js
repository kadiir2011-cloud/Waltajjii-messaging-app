/* Phase 152: accessible My Account menu, reusing existing profile and preference panels. */
(() => {
  "use strict";

  function initMyAccountMenu() {
    const trigger = document.querySelector(".wt-dashboard-account");
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    const accountSection = document.getElementById("wt-account-section");
    const profilePanel = document.getElementById("profile-panel");
    const personalizationPanel = document.getElementById("personalization-panel");
    const logoutButton = document.getElementById("logout-button");
    if (!trigger || !actions || !accountSection || !profilePanel || !personalizationPanel || trigger.dataset.phase152Ready) return;
    trigger.dataset.phase152Ready = "true";
    trigger.setAttribute("role", "button");
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "Open My Account settings");
    trigger.innerHTML = '<span class="wt-account-trigger-avatar" aria-hidden="true">●</span><span class="wt-account-trigger-caret" aria-hidden="true">⌄</span>';

    const style = document.createElement("style");
    style.id = "wt-phase152-account-styles";
    style.textContent = `
      .wt-account-menu-wrap{position:relative;display:flex;align-items:center}
      .wt-dashboard-account{display:flex;align-items:center;justify-content:center;gap:5px;width:auto;min-width:46px;height:44px;padding:3px 7px;border:1px solid #dce6f2;border-radius:999px;background:#fff;color:#17365d;cursor:pointer}
      .wt-account-trigger-avatar{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;overflow:hidden;background:#d9e9f3;color:#176b68;font-size:1.05rem;font-weight:800}
      .wt-account-trigger-avatar img{width:100%;height:100%;object-fit:cover}
      .wt-account-trigger-caret{font-size:1rem;line-height:1}
      .wt-account-menu{position:absolute;z-index:250;top:calc(100% + 10px);right:0;width:min(360px,calc(100vw - 24px));max-height:min(78vh,680px);overflow:auto;padding:10px;border:1px solid #dce5eb;border-radius:18px;background:#fff;color:#172b3a;box-shadow:0 18px 55px rgba(16,43,67,.22)}
      .wt-account-menu[hidden]{display:none}
      .wt-account-menu-head{display:flex;align-items:center;gap:12px;padding:10px 9px 14px;border-bottom:1px solid #e5edf2;margin-bottom:7px}
      .wt-account-menu-head strong{display:block;font-size:1rem}
      .wt-account-menu-head small{display:block;color:#647887;font-size:.8rem}
      .wt-account-menu-avatar{width:48px;height:48px;flex:none;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#d9e9f3;color:#176b68;font-weight:800}
      .wt-account-menu-avatar img{width:100%;height:100%;object-fit:cover}
      .wt-account-menu-item{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:8px 10px;border:0;border-radius:11px;background:transparent;color:inherit;text-align:left;text-decoration:none;box-shadow:none;cursor:pointer}
      .wt-account-menu-item:hover,.wt-account-menu-item:focus-visible{background:#f0f6fa;transform:none}
      .wt-account-menu-icon{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:10px;background:#edf4f8;color:#24516b;font-size:1.1rem}
      .wt-account-menu-copy{display:block;min-width:0;flex:1}
      .wt-account-menu-copy strong{display:block;font-size:.9rem}
      .wt-account-menu-copy small{display:block;color:#647887;font-size:.76rem;font-weight:400;line-height:1.35}
      .wt-account-menu-arrow{color:#718096}
      .wt-account-menu-divider{height:1px;margin:7px 3px;background:#e5edf2}
      .wt-account-menu-item.is-danger{color:#b42318}
      .wt-account-menu-item.is-danger .wt-account-menu-icon{background:#fff0ef;color:#b42318}
      body[data-wt-theme="dark"] .wt-account-menu{background:#17232d;color:#e6edf3;border-color:#344653}
      body[data-wt-theme="dark"] .wt-account-menu-head,body[data-wt-theme="dark"] .wt-account-menu-divider{border-color:#344653;background-color:transparent}
      body[data-wt-theme="dark"] .wt-account-menu-item:hover,body[data-wt-theme="dark"] .wt-account-menu-item:focus-visible{background:#243744}
      body[data-wt-theme="dark"] .wt-account-menu-icon{background:#263b49;color:#d9eaf4}
      body[data-wt-theme="dark"] .wt-account-menu-copy small,body[data-wt-theme="dark"] .wt-account-menu-head small{color:#a9bac8}
      @media(max-width:560px){.wt-account-menu{position:fixed;top:68px;right:12px;width:min(360px,calc(100vw - 24px));max-height:calc(100dvh - 84px)}}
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
        <span class="wt-account-menu-avatar" data-account-avatar>●</span>
        <span><strong data-account-name>My Account</strong><small>Profile and personal preferences</small></span>
      </div>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="profile"><span class="wt-account-menu-icon" aria-hidden="true">♙</span><span class="wt-account-menu-copy"><strong>My Profile</strong><small>Name, username, photo and bio</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="appearance"><span class="wt-account-menu-icon" aria-hidden="true">◐</span><span class="wt-account-menu-copy"><strong>Appearance</strong><small>Theme, accent colour and chat background</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="notifications"><span class="wt-account-menu-icon" aria-hidden="true">♧</span><span class="wt-account-menu-copy"><strong>Notifications</strong><small>Messages, groups and activity alerts</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <div class="wt-account-menu-divider"></div>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="details"><span class="wt-account-menu-icon" aria-hidden="true">▤</span><span class="wt-account-menu-copy"><strong>Account details</strong><small>View your username and profile information</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <button class="wt-account-menu-item" type="button" role="menuitem" data-account-target="language"><span class="wt-account-menu-icon" aria-hidden="true">◎</span><span class="wt-account-menu-copy"><strong>Language</strong><small>Choose your display language</small></span><span class="wt-account-menu-arrow" aria-hidden="true">›</span></button>
      <div class="wt-account-menu-divider"></div>
      <button class="wt-account-menu-item is-danger" type="button" role="menuitem" data-account-target="logout"><span class="wt-account-menu-icon" aria-hidden="true">⇥</span><span class="wt-account-menu-copy"><strong>Log Out</strong><small>Safely sign out of Waltajjii</small></span></button>
    `;
    wrap.append(menu);
    const avatarSlot = menu.querySelector("[data-account-avatar]");
    const triggerAvatar = trigger.querySelector(".wt-account-trigger-avatar");
    const nameSlot = menu.querySelector("[data-account-name]");

    function syncIdentity() {
      const source = document.getElementById("wt-sidebar-avatar");
      const name = document.getElementById("wt-sidebar-username");
      const label = name && name.textContent.trim();
      if (label) nameSlot.textContent = label;
      if (source && source.getAttribute("src") && !source.hidden) {
        const image = document.createElement("img");
        image.src = source.src;
        image.alt = "";
        triggerAvatar.replaceChildren(image.cloneNode());
        avatarSlot.replaceChildren(image);
      } else {
        triggerAvatar.textContent = (label || "W").slice(0,1).toUpperCase();
        avatarSlot.textContent = (label || "W").slice(0,1).toUpperCase();
      }
    }
    syncIdentity();
    const identitySource = document.getElementById("wt-sidebar-username");
    const avatarSource = document.getElementById("wt-sidebar-avatar");
    if (identitySource) new MutationObserver(syncIdentity).observe(identitySource,{childList:true,subtree:true,characterData:true});
    if (avatarSource) new MutationObserver(syncIdentity).observe(avatarSource,{attributes:true,attributeFilter:["src","hidden"]});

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
    trigger.addEventListener("click", event => {
      event.preventDefault();
      if (menu.hidden) openMenu(); else closeMenu(false);
    });
    menu.addEventListener("click", event => {
      const item = event.target.closest("[data-account-target]");
      if (!item) return;
      const target = item.dataset.accountTarget;
      closeMenu(false);
      if (target === "logout") {
        if (logoutButton) logoutButton.click();
        return;
      }
      const home = document.getElementById("wt-home-placeholder");
      if (home) home.hidden = true;
      document.querySelectorAll(".wt-content-section").forEach(section => section.classList.remove("wt-section-active"));
      accountSection.classList.add("wt-section-active");
      profilePanel.classList.add("wt-subsection-hidden");
      personalizationPanel.classList.add("wt-subsection-hidden");
      if (target === "profile" || target === "details") {
        profilePanel.classList.remove("wt-subsection-hidden");
        if (target === "details") {
          const details = profilePanel.querySelector(".profile-private-details");
          if (details) details.open = true;
        }
        profilePanel.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "appearance" || target === "notifications") {
        personalizationPanel.classList.remove("wt-subsection-hidden");
        const destination = target === "notifications" ? document.getElementById("wt-notification-preferences") : personalizationPanel;
        if (destination) destination.scrollIntoView({behavior:"smooth",block:"start"});
      } else if (target === "language") {
        const select = document.getElementById("language-select");
        if (select) {
          select.scrollIntoView({behavior:"smooth",block:"center"});
          select.focus({preventScroll:true});
        }
      }
    });
    document.addEventListener("click", event => {
      if (!wrap.contains(event.target)) closeMenu(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !menu.hidden) closeMenu(true);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",initMyAccountMenu,{once:true});
  else initMyAccountMenu();
})();
