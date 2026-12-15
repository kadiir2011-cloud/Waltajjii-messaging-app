"use strict";

(() => {
  function initializeStoriesHub() {
    const host = document.getElementById("moment-list");
    const form = document.getElementById("moment-form");
    if (!host || !form || document.getElementById("phase161-stories-controls")) return;

    const controls = document.createElement("section");
    controls.id = "phase161-stories-controls";
    controls.className = "phase161-stories-controls";
    controls.setAttribute("aria-label", "Find and organize active stories");

    const searchLabel = document.createElement("label");
    searchLabel.htmlFor = "phase161-stories-search";
    searchLabel.textContent = "Search active stories";
    const search = document.createElement("input");
    search.id = "phase161-stories-search";
    search.type = "search";
    search.maxLength = 80;
    search.placeholder = "Search by member or story text";
    search.autocomplete = "off";

    const audienceLabel = document.createElement("label");
    audienceLabel.htmlFor = "phase161-stories-scope";
    audienceLabel.textContent = "Show";
    const scope = document.createElement("select");
    scope.id = "phase161-stories-scope";
    [["all","All stories"],["mine","My stories"],["followers","Followers"],["everyone","Everyone"]]
      .forEach(([value,label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        scope.appendChild(option);
      });

    const sortLabel = document.createElement("label");
    sortLabel.htmlFor = "phase161-stories-sort";
    sortLabel.textContent = "Order";
    const sort = document.createElement("select");
    sort.id = "phase161-stories-sort";
    [["newest","Newest first"],["expiring","Expiring soon"]].forEach(([value,label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      sort.appendChild(option);
    });

    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "phase161-stories-reset";
    reset.textContent = "Clear filters";
    const count = document.createElement("p");
    count.id = "phase161-stories-count";
    count.className = "phase161-stories-count";
    count.setAttribute("role", "status");
    count.setAttribute("aria-live", "polite");

    controls.append(searchLabel, search, audienceLabel, scope, sortLabel, sort, reset, count);
    host.parentNode.insertBefore(controls, host);

    let sourceOrder = [];
    let applying = false;
    function cards() {
      return [...host.querySelectorAll(":scope > .moment-card")];
    }
    function metadata(card, index) {
      const head = card.querySelector(".moment-card-head");
      const author = head?.querySelector("strong")?.textContent?.trim() || "Waltajjii member";
      const detail = head?.querySelector("span")?.textContent || "";
      const text = card.querySelector(".moment-content")?.textContent || "";
      const own = Boolean(card.querySelector(".moment-delete"));
      const audience = /Everyone/.test(detail) ? "everyone" : "followers";
      const remaining = Number((detail.match(/(\d+)h left/) || [])[1] || 9999);
      return { card, author, detail, text, own, audience, remaining, index };
    }
    function applyFilters() {
      if (applying) return;
      const current = cards();
      if (!current.length) {
        sourceOrder = [];
        count.textContent = "No active stories to show.";
        return;
      }
      const known = new Set(sourceOrder);
      current.forEach(card => { if (!known.has(card)) sourceOrder.push(card); });
      sourceOrder = sourceOrder.filter(card => current.includes(card));
      const query = search.value.trim().toLocaleLowerCase();
      const selectedScope = scope.value;
      const items = sourceOrder.map((card,index) => metadata(card,index)).filter(item => {
        const matchesQuery = !query || (item.author + " " + item.text).toLocaleLowerCase().includes(query);
        const matchesScope = selectedScope === "all"
          || (selectedScope === "mine" && item.own)
          || (selectedScope === "followers" && item.audience === "followers")
          || (selectedScope === "everyone" && item.audience === "everyone");
        return matchesQuery && matchesScope;
      });
      if (sort.value === "expiring") items.sort((a,b) => a.remaining - b.remaining || a.index - b.index);
      else items.sort((a,b) => a.index - b.index);

      applying = true;
      const visible = new Set(items.map(item => item.card));
      sourceOrder.forEach(card => { card.hidden = !visible.has(card); });
      const orderedCards = items.map(item => item.card).concat(sourceOrder.filter(card => !visible.has(card)));
      const currentOrder = cards();
      if (orderedCards.some((card, index) => currentOrder[index] !== card)) {
        orderedCards.forEach(card => host.appendChild(card));
      }
      applying = false;
      count.textContent = items.length + (items.length === 1 ? " story shown" : " stories shown")
        + " · " + (current.length - items.length) + " hidden by filters.";
    }

    [search, scope, sort].forEach(control => control.addEventListener("input", applyFilters));
    reset.addEventListener("click", () => {
      search.value = "";
      scope.value = "all";
      sort.value = "newest";
      applyFilters();
      search.focus();
    });
    const observer = new MutationObserver(() => {
      if (!applying) applyFilters();
    });
    observer.observe(host, { childList: true });
    applyFilters();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeStoriesHub, { once: true });
  } else {
    initializeStoriesHub();
  }
})();
