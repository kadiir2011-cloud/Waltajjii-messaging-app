"use strict";

(() => {
  function initializeCommunitiesHub() {
    const select = document.getElementById("group-select");
    const openButton = document.getElementById("load-group-button");
    const status = document.getElementById("group-status");
    const panel = select?.closest(".group-panel");
    if (!select || !openButton || !panel || document.getElementById("phase162-communities-hub")) return;

    const hub = document.createElement("section");
    hub.id = "phase162-communities-hub";
    hub.className = "phase162-communities-hub";
    hub.setAttribute("aria-labelledby", "phase162-communities-heading");

    const heading = document.createElement("h3");
    heading.id = "phase162-communities-heading";
    heading.textContent = "Your Communities";

    const description = document.createElement("p");
    description.className = "phase162-communities-description";
    description.textContent = "Find and open the groups you already belong to. Membership, privacy, invitations, and group permissions continue to use Waltajjii's existing controls.";

    const searchLabel = document.createElement("label");
    searchLabel.htmlFor = "phase162-communities-search";
    searchLabel.textContent = "Search your communities";
    const search = document.createElement("input");
    search.id = "phase162-communities-search";
    search.type = "search";
    search.maxLength = 80;
    search.placeholder = "Search by community name";
    search.autocomplete = "off";

    const filterLabel = document.createElement("label");
    filterLabel.htmlFor = "phase162-communities-filter";
    filterLabel.textContent = "Show";
    const filter = document.createElement("select");
    filter.id = "phase162-communities-filter";
    [["all","All communities"],["unread","Unread communities"]].forEach(([value,label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      filter.appendChild(option);
    });

    const sortLabel = document.createElement("label");
    sortLabel.htmlFor = "phase162-communities-sort";
    sortLabel.textContent = "Order";
    const sort = document.createElement("select");
    sort.id = "phase162-communities-sort";
    [["name","Name A–Z"],["unread","Most unread first"]].forEach(([value,label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      sort.appendChild(option);
    });

    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "secondary";
    clear.textContent = "Clear filters";

    const count = document.createElement("p");
    count.id = "phase162-communities-count";
    count.className = "phase162-communities-count";
    count.setAttribute("role", "status");
    count.setAttribute("aria-live", "polite");

    const cards = document.createElement("div");
    cards.id = "phase162-communities-list";
    cards.className = "phase162-communities-list";
    cards.setAttribute("aria-label", "Your community list");

    hub.append(heading, description, searchLabel, search, filterLabel, filter, sortLabel, sort, clear, count, cards);
    const groupLabel = select.labels?.[0] || null;
    panel.insertBefore(hub, groupLabel || select);

    function readCommunities() {
      return [...select.options].filter(option => option.value).map(option => {
        const text = option.textContent.trim();
        const unreadMatch = text.match(/(\d+) unread/);
        const memberMatch = text.match(/\((\d+)\)/);
        return {
          id: option.value,
          name: text.replace(/\s*\(\d+\).*$/, "").trim(),
          members: memberMatch ? Number(memberMatch[1]) : null,
          unread: unreadMatch ? Number(unreadMatch[1]) : 0
        };
      });
    }

    function render() {
      const query = search.value.trim().toLocaleLowerCase();
      const selectedFilter = filter.value;
      let items = readCommunities().filter(item =>
        (!query || item.name.toLocaleLowerCase().includes(query)) &&
        (selectedFilter !== "unread" || item.unread > 0)
      );
      if (sort.value === "unread") {
        items.sort((a,b) => b.unread - a.unread || a.name.localeCompare(b.name));
      } else {
        items.sort((a,b) => a.name.localeCompare(b.name));
      }

      cards.replaceChildren();
      items.forEach(item => {
        const card = document.createElement("article");
        card.className = "phase162-community-card";
        const title = document.createElement("h4");
        title.textContent = item.name;
        const meta = document.createElement("p");
        meta.className = "phase162-community-meta";
        meta.textContent = (item.members === null ? "Member count unavailable" :
          item.members + (item.members === 1 ? " member" : " members")) +
          (item.unread ? " · " + item.unread + (item.unread === 1 ? " unread message" : " unread messages") : " · No unread messages");
        const open = document.createElement("button");
        open.type = "button";
        open.textContent = "Open community";
        open.setAttribute("aria-label", "Open community " + item.name);
        open.addEventListener("click", () => {
          select.value = item.id;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          openButton.click();
          status?.scrollIntoView?.({ block: "nearest" });
        });
        card.append(title, meta, open);
        cards.appendChild(card);
      });

      const total = readCommunities().length;
      count.textContent = items.length + (items.length === 1 ? " community shown" : " communities shown") +
        " · " + total + " total memberships.";
      if (!total) {
        const empty = document.createElement("p");
        empty.className = "phase162-communities-empty";
        empty.textContent = "You have not joined any communities yet. Use Create group or an invitation to get started.";
        cards.appendChild(empty);
      } else if (!items.length) {
        const empty = document.createElement("p");
        empty.className = "phase162-communities-empty";
        empty.textContent = "No communities match these filters. Clear the filters to see all your communities.";
        cards.appendChild(empty);
      }
    }

    [search, filter, sort].forEach(control => control.addEventListener("input", render));
    clear.addEventListener("click", () => {
      search.value = "";
      filter.value = "all";
      sort.value = "name";
      render();
      search.focus();
    });

    const observer = new MutationObserver(render);
    observer.observe(select, { childList: true, subtree: true, characterData: true });
    select.addEventListener("change", render);
    document.getElementById("refresh-groups-button")?.addEventListener("click", () => {
      window.setTimeout(render, 0);
    });
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeCommunitiesHub, { once: true });
  } else {
    initializeCommunitiesHub();
  }
})();
