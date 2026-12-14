"use strict";

(() => {
  let active = false;
  let mounted = false;
  let generation = 0;
  let refreshSequence = 0;
  const inFlight = new Set();
  const api = () => window.WaltajjiiApi;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const statusText = (node, message) => { node.textContent = message; };
  const action = async (key, button, status, work, after) => {
    if (inFlight.has(key)) return;
    inFlight.add(key);
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      await work();
      if (active && after) await after();
    } catch (error) {
      statusText(status, error?.message || "The action could not be completed. Please try again.");
    } finally {
      inFlight.delete(key);
      button.removeAttribute("aria-busy");
      if (button.isConnected) button.disabled = false;
    }
  };

  async function load() {
    const anchor = document.getElementById("phase163-community-discovery");
    if (!active || !anchor) return;
    if (mounted && document.getElementById("phase164-community-engagement")) return;
    mounted = true;
    const section = make("section", undefined, "phase164-engagement");
    section.id = "phase164-community-engagement";
    section.setAttribute("aria-labelledby", "phase164-heading");
    const heading = make("h3", "Community requests and membership");
    heading.id = "phase164-heading";
    heading.tabIndex = -1;
    const intro = make("p", "Track your pending requests, review requests for communities you administer, or leave a community.");
    const status = make("p", "Loading community information…", "phase164-status");
    status.id = "phase164-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    status.setAttribute("aria-atomic", "true");
    const mineHeading = make("h4", "Your pending join requests");
    const mine = make("div", undefined, "phase164-list");
    const adminHeading = make("h4", "Requests awaiting your review");
    const admin = make("div", undefined, "phase164-list");
    const memberHeading = make("h4", "Your memberships");
    const memberships = make("div", undefined, "phase164-list");
    section.append(heading, intro, status, mineHeading, mine, adminHeading, admin, memberHeading, memberships);
    anchor.insertAdjacentElement("afterend", section);

    function clearForSessionEnd() {
      active = false;
      generation += 1;
      refreshSequence += 1;
      inFlight.clear();
      section.remove();
      mounted = false;
    }

    async function refresh() {
      if (!active || !section.isConnected) return;
      const sequence = ++refreshSequence;
      const session = generation;
      statusText(status, "Loading community requests and memberships…");
      section.setAttribute("aria-busy", "true");
      try {
        const [mineResult, groupsResult] = await Promise.all([
          api()("/api/community-engagement/mine"),
          api()("/api/groups/")
        ]);
        if (!active || session !== generation || sequence !== refreshSequence || !section.isConnected) return;
        mine.replaceChildren();
        admin.replaceChildren();
        memberships.replaceChildren();
        const requests = Array.isArray(mineResult.requests) ? mineResult.requests : [];
        if (!requests.length) mine.append(make("p", "You have no pending join requests."));
        for (const request of requests) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", request.groupName), make("p", "Pending administrator approval"));
          const cancel = make("button", "Cancel request");
          cancel.type = "button";
          cancel.setAttribute("aria-label", "Cancel join request for " + request.groupName);
          cancel.addEventListener("click", () => action(
            "cancel:" + request.groupId, cancel, status,
            () => api()("/api/community-engagement/" + encodeURIComponent(request.groupId) + "/request", { method: "DELETE" }),
            refresh
          ));
          row.append(cancel);
          mine.append(row);
        }
        const groups = Array.isArray(groupsResult.groups) ? groupsResult.groups : [];
        const admins = groups.filter(group => group.myRole === "admin");
        if (!admins.length) admin.append(make("p", "You do not administer any communities."));
        for (const group of admins) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", group.name));
          const list = make("div", undefined, "phase164-list");
          list.setAttribute("aria-live", "polite");
          const button = make("button", "Load pending requests");
          button.type = "button";
          button.setAttribute("aria-label", "Load pending join requests for " + group.name);
          button.addEventListener("click", () => action(
            "load:" + group.id, button, status,
            async () => {
              const result = await api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/requests");
              list.replaceChildren();
              if (!Array.isArray(result.requests) || !result.requests.length) list.append(make("p", "No pending requests."));
              for (const request of result.requests || []) {
                const item = make("div", undefined, "phase164-request");
                item.append(make("span", request.username + " · " + request.createdAt));
                for (const decision of ["approved", "rejected"]) {
                  const approve = decision === "approved";
                  const actionButton = make("button", approve ? "Approve" : "Reject");
                  actionButton.type = "button";
                  actionButton.setAttribute("aria-label", (approve ? "Approve " : "Reject ") + request.username + " for " + group.name);
                  actionButton.addEventListener("click", () => action(
                    "decision:" + group.id + ":" + request.requestId, actionButton, status,
                    () => api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/requests/" + encodeURIComponent(request.requestId) + "/decision", {
                      method: "POST", body: JSON.stringify({ decision })
                    }),
                    refresh
                  ));
                  item.append(actionButton);
                }
                list.append(item);
              }
            }
          ));
          row.append(button, list);
          admin.append(row);
        }
        if (!groups.length) memberships.append(make("p", "You have not joined any communities."));
        for (const group of groups) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", group.name), make("p", group.myRole === "admin" ? "Administrator" : "Member"));
          const leave = make("button", "Leave community");
          leave.type = "button";
          leave.setAttribute("aria-label", "Leave " + group.name);
          leave.addEventListener("click", () => {
            if (!window.confirm("Leave " + group.name + "?")) return;
            return action(
              "leave:" + group.id, leave, status,
              () => api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/leave", { method: "DELETE" }),
              async () => { await window.WaltajjiiLoadGroups?.(); await refresh(); }
            );
          });
          row.append(leave);
          memberships.append(row);
        }
        statusText(status, "Community request information updated.");
      } catch (error) {
        if (active && session === generation && sequence === refreshSequence) {
          statusText(status, error?.message || "Community engagement is temporarily unavailable. Please retry.");
          const retry = make("button", "Retry loading community information");
          retry.type = "button";
          retry.addEventListener("click", refresh, { once: true });
          status.append(" ", retry);
        }
      } finally {
        if (session === generation && sequence === refreshSequence) section.removeAttribute("aria-busy");
      }
    }

    window.addEventListener("waltajjii:groups-updated", refresh);
    window.addEventListener("waltajjii:session-ended", clearForSessionEnd);
    window.addEventListener("waltajjii:logout", clearForSessionEnd);
    await refresh();
  }

  window.addEventListener("waltajjii:session", () => {
    active = true;
    generation += 1;
    refreshSequence += 1;
    document.getElementById("phase164-community-engagement")?.remove();
    mounted = false;
    load();
  });
  window.addEventListener("waltajjii:session-ended", () => {
    active = false;
    generation += 1;
    refreshSequence += 1;
    mounted = false;
    document.getElementById("phase164-community-engagement")?.remove();
  });
  window.addEventListener("waltajjii:logout", () => {
    active = false;
    generation += 1;
    refreshSequence += 1;
    mounted = false;
    document.getElementById("phase164-community-engagement")?.remove();
  });
  if (document.readyState !== "loading" && window.WaltajjiiApi) {
    active = true;
    load();
  }
})();
