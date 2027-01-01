"use strict";
(() => {
  const main = document.querySelector("main");
  const map = document.getElementById("wt-ethiopia-origins");
  const nav = document.querySelector(".wt-nav-hub-group .wt-hub-children");
  if (!main || !map || !nav || document.getElementById("wt-digital-ecosystem")) return;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const section = make("section", "wt-ecosystem");
  section.id = "wt-digital-ecosystem";
  section.hidden = true;
  section.setAttribute("aria-labelledby", "wt-ecosystem-title");

  const header = make("div", "wt-ecosystem-header");
  const intro = make("div", "wt-ecosystem-intro");
  intro.append(
    make("p", "wt-ecosystem-eyebrow", "WALTAJJII HUB · ETHIOPIA"),
    make("h2", "", "Ethiopia-focused digital ecosystem"),
    make("p", "", "One connected place to explore Ethiopia, trade, learn, and discover events and opportunities. Choose a pillar to open its existing Waltajjii workspace.")
  );
  const close = make("button", "wt-ecosystem-close", "Back to Waltajjii");
  close.type = "button";
  close.addEventListener("click", () => {
    section.hidden = true;
    document.querySelector(".wt-nav-hub-group summary")?.focus();
  });
  header.append(intro, close);

  const cards = make("div", "wt-ecosystem-grid");
  const pillars = [
    {
      key: "origins", icon: "🇪🇹", title: "Ethiopia: Land of Origins",
      summary: "Explore regional states, cities, heritage, ancient places and natural destinations on the public interactive map.",
      detail: "Includes the requested Jimma Abajifar Palace, Sof Omar Cave, Asella, Shashemene, Bale Robe and Munessa (Kersa). Assab is clearly identified as a historical coastal reference in present-day Eritrea.",
      action: "Explore the map", target: "origins", access: "Public guide"
    },
    {
      key: "marketplace", icon: "🏬", title: "Digital Marketplace",
      summary: "Discover approved listings, search by category and location, and create listings with pictures, video or document previews.",
      detail: "Seller tools, moderation and media handling remain in the Marketplace workspace. Buyers should verify sellers and arrangements independently.",
      action: "Open Marketplace", target: "marketplace", access: "Browse publicly · sign in to sell"
    },
    {
      key: "learning", icon: "🎓", title: "Learning & Professional Development",
      summary: "Find courses, explore lessons, enrol and track learning progress in one place.",
      detail: "Course access and progress use Waltajjii's Learning service and require a signed-in account.",
      action: "Open Learning", target: "learning", access: "Sign in required"
    },
    {
      key: "opportunities", icon: "🌱", title: "Events & Opportunities",
      summary: "Discover community events, member services, jobs, scholarships, grants, training and volunteering opportunities.",
      detail: "Members can submit and manage listings; approved public listings are discoverable by everyone. Administrator review and reporting controls remain in the Hub.",
      action: "Explore the Hub", target: "events", access: "Browse publicly · sign in to publish"
    },
    {
      key: "ai", icon: "🌐", title: "Artificial Intelligence & Multilingual Capabilities",
      summary: "Use AI to summarize selected messages, draft replies and extract action items; translate text and voice transcripts; and add live call captions with optional interpretation.",
      detail: "AI processes only the text or audio you choose and submit after consent. Caption sharing is optional, automatic call translation is off by default, and AI drafts are never sent automatically.",
      action: "Open AI & Languages", target: "ai", access: "Sign in required"
    }
  ];

  function openExistingPillar(target) {
    section.hidden = true;
    const selectors = {
      origins: "#wt-ethiopia-open",
      marketplace: '[data-wt-hub-marketplace="true"]',
      learning: 'a[href="#wt-learning-section"]',
      events: '[data-wt-hub-events-services-opportunities="true"]',
      ai: 'a[href="#wt-language-bridge-page"]',
      services: '[data-wt-hub-services="true"]',
      opportunities: '[data-wt-hub-opportunities="true"]'
    };
    const link = document.querySelector(selectors[target]);
    if (!link) {
      section.hidden = false;
      const status = document.getElementById("wt-ecosystem-status");
      if (status) status.textContent = "This workspace is not available on this page yet. Please refresh and try again.";
      return;
    }
    link.click();
    if (target === "origins") {
      document.getElementById("wt-ethiopia-map-title")?.focus({ preventScroll: true });
    } else if (target === "marketplace") {
      document.getElementById("wt-marketplace-heading")?.focus({ preventScroll: true });
    } else if (target === "learning") {
      document.getElementById("wt-learning-heading")?.focus({ preventScroll: true });
    } else if (target === "events") {
      document.getElementById("wt-hub-posts-heading")?.focus({ preventScroll: true });
    } else if (target === "ai") {
      document.querySelector("#wt-language-bridge-page h2")?.focus({ preventScroll: true });
    }
  }

  pillars.forEach(pillar => {
    const card = make("article", "wt-ecosystem-card");
    const top = make("div", "wt-ecosystem-card-top");
    top.append(make("span", "wt-ecosystem-icon", pillar.icon), make("span", "wt-ecosystem-access", pillar.access));
    const title = make("h3", "", pillar.title);
    const summary = make("p", "wt-ecosystem-summary", pillar.summary);
    const detail = make("p", "wt-ecosystem-detail", pillar.detail);
    const actions = make("div", "wt-ecosystem-actions");
    const action = make("button", "wt-ecosystem-action", pillar.action);
    action.type = "button";
    action.dataset.ecosystemTarget = pillar.target;
    action.addEventListener("click", () => openExistingPillar(pillar.target));
    actions.append(action);
    if (pillar.target === "events") {
      for (const [target, label] of [["services", "Browse Services"], ["opportunities", "Browse Opportunities"]]) {
        const shortcut = make("button", "wt-ecosystem-shortcut", label);
        shortcut.type = "button";
        shortcut.addEventListener("click", () => openExistingPillar(target));
        actions.append(shortcut);
      }
    }
    card.append(top, title, summary, detail, actions);
    cards.append(card);
  });

  const note = make("p", "wt-ecosystem-note",
    "Trust and accuracy: community listings are member-submitted and subject to review; Waltajjii does not guarantee third-party events, services, sellers or opportunities. Geographic and heritage descriptions should be checked against authoritative sources before travel or other consequential decisions.");
  note.setAttribute("role", "note");
  const status = make("p", "wt-ecosystem-status", "");
  status.id = "wt-ecosystem-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  section.append(header, cards, note, status);
  map.insertAdjacentElement("afterend", section);

  const navLink = make("a", "wt-hub-child wt-hub-child-link");
  navLink.href = "#wt-digital-ecosystem";
  navLink.setAttribute("role", "listitem");
  navLink.setAttribute("aria-label", "Open Ethiopia-focused digital ecosystem");
  navLink.append(
    make("span", "wt-hub-child-icon", "🌍"),
    (() => {
      const copy = make("span", "wt-hub-child-copy");
      copy.append(make("strong", "", "Digital Ecosystem"));
      return copy;
    })()
  );
  navLink.addEventListener("click", event => {
    event.preventDefault();
    section.hidden = false;
    section.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("wt-ecosystem-title")?.focus({ preventScroll: true });
  });
  nav.insertBefore(navLink, nav.firstChild);

  const title = section.querySelector("h2");
  if (title) { title.id = "wt-ecosystem-title"; title.tabIndex = -1; }
  if (window.location.hash === "#wt-digital-ecosystem") {
    section.hidden = false;
  }
})();

/* Load the Phases 249–254 long-term ecosystem expansion. */
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/phase249-254-long-term-ecosystem.css?v=1";
  document.head.append(css);
  const script = document.createElement("script");
  script.src = "/phase249-254-long-term-ecosystem.js?v=1";
  script.defer = true;
  document.body.append(script);
})();
