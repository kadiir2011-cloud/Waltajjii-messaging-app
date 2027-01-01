"use strict";
/* Phases 249–254: connected ecosystem navigation and capability transparency. */
(() => {
  const init = () => {
    const root = document.getElementById("wt-digital-ecosystem");
    if (!root || root.dataset.phase249Ready === "true") return;
    root.dataset.phase249Ready = "true";
    const section = document.createElement("section");
    section.className = "wt-ecosystem-expansion";
    section.setAttribute("aria-labelledby", "wt-ecosystem-expansion-title");
    const heading = document.createElement("div");
    heading.className = "wt-ecosystem-expansion-heading";
    const title = document.createElement("h3");
    title.id = "wt-ecosystem-expansion-title";
    title.textContent = "Long-term ecosystem development";
    const intro = document.createElement("p");
    intro.textContent = "Six connected areas build on Waltajjii’s existing community, learning, heritage and organization foundations. Integrations not yet available are clearly identified rather than presented as live services.";
    heading.append(title, intro);
    const grid = document.createElement("div");
    grid.className = "wt-ecosystem-expansion-grid";
    const items = [
      {phase:"249",name:"Waltajjii Communities 2.0",desc:"Community spaces, groups and channels, with existing membership and group-governance controls.",target:"#wt-groups-section",label:"Open Communities",status:"Existing foundations"},
      {phase:"250",name:"Waltajjii Learning",desc:"Course catalogue, lesson details, enrolment and private learner progress, including Afaan Oromoo learning content.",target:"#wt-learning-section",label:"Open Learning",status:"Existing foundations"},
      {phase:"251",name:"Waltajjii Heritage",desc:"Ethiopia: Land of Origins, regional places, cultural heritage and destinations through the existing public map experience.",target:"#wt-ethiopia-open",label:"Explore Heritage",status:"Existing foundations"},
      {phase:"252",name:"Waltajjii Professional",desc:"Organization discovery and business connections through the existing Business Hub. Dedicated professional profiles and collaboration tools remain future work.",target:"#wt-business-hub",label:"Open Business Hub",status:"Partial foundation"},
      {phase:"253",name:"Waltajjii Developer Platform",desc:"A future governed API and integration programme: developer registration, scoped credentials, documentation, webhooks, quotas and auditability. No public developer keys or API portal are enabled by this release.",target:null,label:"View platform scope",status:"Roadmap · not yet enabled"},
      {phase:"254",name:"Enterprise & institutional edition",desc:"A future organization-grade layer for tenant administration, delegated roles, policy controls, audit and collaboration. Existing organization discovery is not equivalent to enterprise administration.",target:"#wt-business-hub",label:"View organization directory",status:"Roadmap · admin layer not enabled"}
    ];
    const status = document.createElement("p");
    status.className = "wt-ecosystem-expansion-status";
    status.setAttribute("role","status");
    status.setAttribute("aria-live","polite");
    for (const item of items) {
      const card = document.createElement("article");
      card.className = "wt-ecosystem-expansion-card";
      const eyebrow = document.createElement("p"); eyebrow.className = "wt-ecosystem-expansion-phase"; eyebrow.textContent = "PHASE " + item.phase;
      const h = document.createElement("h4"); h.textContent = item.name;
      const p = document.createElement("p"); p.textContent = item.desc;
      const badge = document.createElement("span"); badge.className = "wt-ecosystem-expansion-status-label"; badge.textContent = item.status;
      const button = document.createElement("button"); button.type = "button"; button.textContent = item.label;
      button.addEventListener("click", () => {
        if (!item.target) { status.textContent = "Developer Platform is a planned capability. This release does not issue API credentials, expose public API documentation or enable third-party integrations."; return; }
        const target = document.querySelector(item.target);
        if (!target) { status.textContent = "This existing workspace is not available on this page. Refresh Waltajjii and try again."; return; }
        if (item.target === "#wt-ethiopia-open") target.click();
        else { target.scrollIntoView({behavior:"smooth",block:"start"}); target.focus?.({preventScroll:true}); }
      });
      card.append(eyebrow,h,p,badge,button);
      grid.append(card);
    }
    section.append(heading,grid,status);
    root.append(section);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",init,{once:true}); else init();
})();
