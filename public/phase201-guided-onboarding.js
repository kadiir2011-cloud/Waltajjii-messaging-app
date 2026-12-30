/* Phase 201: guided onboarding and searchable contextual help. */
"use strict";
(() => {
  const KEY = "waltajjii-phase201-help-dismissed";
  const steps = [
    {title:"Find anything quickly",body:"Use the dashboard search or press Ctrl/Command + K to find destinations and tools.",target:"#wt-dashboard-search",tip:"Search stays on this device; it does not inspect private message content."},
    {title:"Use your main navigation",body:"Open Communication, groups, learning, Marketplace, Events, Services and other workspaces from the main navigation.",target:"#wt-sidebar",tip:"On smaller screens, use the navigation button to show or hide the menu."},
    {title:"Make a personal workspace",body:"Pin the places you visit most and return to recent destinations from My workspace.",target:".wt-phase200-trigger",tip:"Your pins and recent destinations are saved locally in this browser."},
    {title:"Keep in touch",body:"Open People online and Communication to find contacts, messages and calls.",target:"#wt-online-people",tip:"Your availability and communication controls remain under your account settings."},
    {title:"Choose your notification settings",body:"Control message, group and activity alerts, quiet hours and private previews.",target:"#wt-notification-preferences",tip:"Message previews are off by default to protect privacy on shared screens."}
  ];
  const articles = [
    {title:"Messages and calls",category:"Communication",body:"Open Communication from the main menu, then choose Messages, Calls or Voice messages. Each workspace opens separately.",href:"#wt-communication-section"},
    {title:"Groups and communities",category:"Community",body:"Use the main menu to open your groups and community spaces. Group management and notification controls are available inside their relevant areas.",href:"#wt-groups-section"},
    {title:"Marketplace",category:"Marketplace",body:"Browse listings, open a listing to inspect its details and media, and use the available seller contact or purchase workflow.",href:"#wt-marketplace-section"},
    {title:"Learning and development",category:"Learning",body:"Open Learning to browse available learning resources and continue your learning activities.",href:"#wt-learning-section"},
    {title:"Events and opportunities",category:"Hub",body:"Open the Hub areas for Events, Services and Opportunities to explore community information and listings.",href:"#wt-events-section"},
    {title:"Language and AI tools",category:"AI & Languages",body:"Open AI & Languages to access translation and the available AI assistance. Content is only submitted when you choose an AI action.",href:"#wt-language-bridge-page"},
    {title:"Privacy and notifications",category:"Settings",body:"Visit notification preferences to control alerts, quiet hours and message previews. Review account security and privacy settings under My account.",href:"#wt-notification-preferences"}
  ];
  const init = () => {
    if (document.documentElement.dataset.phase201Ready === "true") return;
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase201Ready = "true";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "wt-phase201-trigger";
    trigger.textContent = "Help";
    trigger.setAttribute("aria-haspopup","dialog");
    trigger.setAttribute("aria-label","Open Waltajjii help and guided tour");
    actions.append(trigger);
    const dialog = document.createElement("dialog");
    dialog.className = "wt-phase201-dialog";
    dialog.setAttribute("aria-labelledby","wt-phase201-title");
    dialog.innerHTML = `
      <header class="wt-phase201-head"><div><p class="wt-phase201-eyebrow">WALTAJJII SUPPORT</p><h2 id="wt-phase201-title">Help and getting started</h2><p class="wt-phase201-subtitle">A quick guide to the tools and workspaces.</p></div><button type="button" class="wt-phase201-close" aria-label="Close help">×</button></header>
      <div class="wt-phase201-tabs"><button type="button" data-view="guide" aria-pressed="true">Guided tour</button><button type="button" data-view="topics" aria-pressed="false">Help topics</button></div>
      <section class="wt-phase201-view" data-panel="guide"><div class="wt-phase201-progress" aria-live="polite"></div><h3 class="wt-phase201-step-title"></h3><p class="wt-phase201-step-body"></p><p class="wt-phase201-tip"></p><div class="wt-phase201-controls"><button type="button" class="wt-phase201-back secondary">Back</button><button type="button" class="wt-phase201-next">Next</button></div></section>
      <section class="wt-phase201-view" data-panel="topics" hidden><label class="wt-phase201-search-label" for="wt-phase201-search">Search help topics</label><input id="wt-phase201-search" type="search" placeholder="Try messages, Marketplace or privacy"><div class="wt-phase201-results" role="list"></div><p class="wt-phase201-empty" hidden>No matching help topics. Try a shorter search.</p></section>
      <footer class="wt-phase201-foot"><label><input type="checkbox" class="wt-phase201-dismiss"> Don't show this guide automatically</label><span>Help preferences stay on this device.</span></footer>`;
    document.body.append(dialog);
    let step = 0;
    const $ = selector => dialog.querySelector(selector);
    const renderStep = () => {
      const item = steps[step];
      $(".wt-phase201-progress").textContent = `Step ${step+1} of ${steps.length}`;
      $(".wt-phase201-step-title").textContent = item.title;
      $(".wt-phase201-step-body").textContent = item.body;
      $(".wt-phase201-tip").textContent = item.tip;
      $(".wt-phase201-back").disabled = step === 0;
      $(".wt-phase201-next").textContent = step === steps.length-1 ? "Finish" : "Next";
    };
    const renderTopics = () => {
      const query = ($("#wt-phase201-search").value || "").trim().toLocaleLowerCase();
      const matches = articles.filter(a => (a.title+" "+a.category+" "+a.body).toLocaleLowerCase().includes(query));
      $(".wt-phase201-results").replaceChildren();
      matches.forEach(article => {
        const link = document.createElement("a");
        link.className = "wt-phase201-topic";
        link.href = article.href;
        const title = document.createElement("strong");
        title.textContent = article.title;
        const category = document.createElement("small");
        category.textContent = article.category;
        const body = document.createElement("p");
        body.textContent = article.body;
        link.append(title,category,body);
        link.addEventListener("click", () => dialog.close());
        $(".wt-phase201-results").append(link);
      });
      $(".wt-phase201-empty").hidden = matches.length !== 0;
    };
    const setView = view => {
      dialog.querySelectorAll("[data-panel]").forEach(panel => panel.hidden = panel.dataset.panel !== view);
      dialog.querySelectorAll("[data-view]").forEach(button => button.setAttribute("aria-pressed",String(button.dataset.view === view)));
      if (view === "topics") { renderTopics(); $("#wt-phase201-search").focus(); }
    };
    const close = () => dialog.close();
    trigger.addEventListener("click", () => { step=0; renderStep(); setView("guide"); dialog.showModal(); });
    $(".wt-phase201-close").addEventListener("click",close);
    $(".wt-phase201-back").addEventListener("click",() => { step=Math.max(0,step-1); renderStep(); });
    $(".wt-phase201-next").addEventListener("click",() => {
      if (step < steps.length-1) { step++; renderStep(); return; }
      if ($(".wt-phase201-dismiss").checked) { try { localStorage.setItem(KEY,"1"); } catch {} }
      close();
    });
    dialog.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click",() => setView(button.dataset.view)));
    $("#wt-phase201-search").addEventListener("input",renderTopics);
    dialog.addEventListener("click",event => { if (event.target === dialog) close(); });
    renderStep();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
