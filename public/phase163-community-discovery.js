"use strict";

(() => {
  let active = false;
  let requestVersion = 0;
  const api = () => window.WaltajjiiApi;
  function mount() {
    const anchor = document.getElementById("phase162-communities-hub");
    if (!anchor || document.getElementById("phase163-community-discovery")) return;
    const section = document.createElement("section");
    section.id = "phase163-community-discovery";
    section.className = "phase163-discovery";
    section.setAttribute("aria-labelledby", "phase163-discovery-heading");
    const heading = document.createElement("h3");
    heading.id = "phase163-discovery-heading";
    heading.textContent = "Discover Communities";
    const intro = document.createElement("p");
    intro.textContent = "Explore communities that administrators have made public. Private communities never appear here.";
    const controls = document.createElement("div");
    controls.className = "phase163-discovery-controls";
    const label = document.createElement("label");
    label.htmlFor = "phase163-discovery-search";
    label.textContent = "Search public communities";
    const search = document.createElement("input");
    search.id = "phase163-discovery-search";
    search.type = "search";
    search.maxLength = 80;
    search.placeholder = "Search by name or description";
    const sortLabel = document.createElement("label");
    sortLabel.htmlFor = "phase163-discovery-sort";
    sortLabel.textContent = "Order";
    const sort = document.createElement("select");
    sort.id = "phase163-discovery-sort";
    [["newest","Recently added"],["name","Name A–Z"],["members","Most members"]].forEach(([value,text]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      sort.appendChild(option);
    });
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "secondary";
    refresh.textContent = "Refresh";
    controls.append(label, search, sortLabel, sort, refresh);
    const status = document.createElement("p");
    status.className = "phase163-discovery-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const list = document.createElement("div");
    list.className = "phase163-discovery-list";
    list.setAttribute("aria-label", "Public communities");
    section.append(heading, intro, controls, status, list);
    anchor.insertAdjacentElement("afterend", section);

    function render(items) {
      const order = sort.value;
      if (order === "name") items.sort((a,b) => a.name.localeCompare(b.name));
      if (order === "members") items.sort((a,b) => b.memberCount - a.memberCount || a.name.localeCompare(b.name));
      list.replaceChildren();
      items.forEach(item => {
        const card = document.createElement("article");
        card.className = "phase163-discovery-card";
        const title = document.createElement("h4");
        title.textContent = item.name;
        const description = document.createElement("p");
        description.textContent = item.description || "No public description provided.";
        const meta = document.createElement("p");
        meta.className = "phase163-discovery-meta";
        meta.textContent = item.memberCount + (item.memberCount === 1 ? " member" : " members") +
          (item.approvalRequired ? " · Admin approval required" : " · Open membership");
        const action = document.createElement("button");
        action.type = "button";
        action.textContent = item.isMember ? "Already joined" :
          item.joinRequestStatus === "pending" ? "Request pending" :
          item.approvalRequired ? "Request to join" : "Join community";
        action.disabled = item.isMember || item.joinRequestStatus === "pending";
        action.setAttribute("aria-label", (action.textContent) + ": " + item.name);
        action.addEventListener("click", async () => {
          action.disabled = true;
          action.textContent = "Submitting…";
          try {
            const result = await api()("/api/community-discovery/" + encodeURIComponent(item.id) + "/join", {
              method: "POST", body: "{}"
            });
            item.isMember = Boolean(result.joined);
            item.joinRequestStatus = result.pending ? "pending" : null;
            action.textContent = result.pending ? "Request pending" : "Joined";
            meta.textContent = result.pending
              ? meta.textContent.replace(" · Open membership", " · Admin approval required")
              : meta.textContent;
            status.textContent = result.message;
            if (result.joined) await window.WaltajjiiLoadGroups?.();
          } catch (error) {
            status.textContent = error.message || "Could not join this community.";
            action.disabled = false;
            action.textContent = item.approvalRequired ? "Request to join" : "Join community";
          }
        });
        card.append(title, description, meta, action);
        list.appendChild(card);
      });
      if (!items.length) {
        const empty = document.createElement("p");
        empty.className = "phase163-discovery-empty";
        empty.textContent = "No public communities match your search yet.";
        list.appendChild(empty);
      }
    }

    async function load() {
      const version = ++requestVersion;
      status.textContent = "Loading public communities…";
      list.replaceChildren();
      try {
        const result = await api()("/api/community-discovery/discover?q=" + encodeURIComponent(search.value.trim()));
        if (version !== requestVersion) return;
        render(result.communities || []);
        status.textContent = (result.communities || []).length + " public communities found.";
      } catch (error) {
        if (version !== requestVersion) return;
        status.textContent = error.message || "Community discovery is temporarily unavailable.";
      }
    }
    let searchTimer;
    search.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(load, 180);
    });
    sort.addEventListener("change", load);
    refresh.addEventListener("click", load);
    load();
  }
  window.addEventListener("waltajjii:session", () => {
    active = true;
    if (active) mount();
  });
  window.addEventListener("waltajjii:groups-updated", () => {
    if (active) mount();
  });
  if (document.readyState !== "loading") mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();
