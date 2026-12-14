"use strict";

(() => {
  let active = false;
  const api = () => window.WaltajjiiApi;
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  async function load() {
    const anchor = document.getElementById("phase163-community-discovery");
    if (!anchor || document.getElementById("phase164-community-engagement")) return;
    const section = make("section", undefined, "phase164-engagement");
    section.id = "phase164-community-engagement";
    section.setAttribute("aria-labelledby", "phase164-heading");
    const heading = make("h3", "Community requests and membership");
    heading.id = "phase164-heading";
    const intro = make("p", "Track your pending requests, review requests for communities you administer, or leave a community.");
    const status = make("p", "", "phase164-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const mineHeading = make("h4", "Your pending join requests");
    const mine = make("div", undefined, "phase164-list");
    const adminHeading = make("h4", "Requests awaiting your review");
    const admin = make("div", undefined, "phase164-list");
    const memberHeading = make("h4", "Your memberships");
    const memberships = make("div", undefined, "phase164-list");
    section.append(heading, intro, status, mineHeading, mine, adminHeading, admin, memberHeading, memberships);
    anchor.insertAdjacentElement("afterend", section);

    async function refresh() {
      status.textContent = "Loading community requests and memberships…";
      mine.replaceChildren(); admin.replaceChildren(); memberships.replaceChildren();
      try {
        const [mineResult, groupsResult] = await Promise.all([
          api()("/api/community-engagement/mine"),
          api()("/api/groups/")
        ]);
        const requests = mineResult.requests || [];
        if (!requests.length) mine.append(make("p", "You have no pending join requests."));
        for (const request of requests) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", request.groupName), make("p", "Pending administrator approval"));
          const cancel = make("button", "Cancel request");
          cancel.type = "button";
          cancel.addEventListener("click", async () => {
            cancel.disabled = true;
            try { await api()("/api/community-engagement/" + encodeURIComponent(request.groupId) + "/request", { method: "DELETE" }); await refresh(); }
            catch (error) { status.textContent = error.message || "Could not cancel request."; cancel.disabled = false; }
          });
          row.append(cancel); mine.append(row);
        }
        const groups = groupsResult.groups || [];
        const admins = groups.filter(group => group.myRole === "admin");
        if (!admins.length) admin.append(make("p", "You do not administer any communities."));
        for (const group of admins) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", group.name));
          const list = make("div", undefined, "phase164-list");
          const button = make("button", "Load pending requests");
          button.type = "button";
          button.addEventListener("click", async () => {
            button.disabled = true; list.replaceChildren();
            try {
              const result = await api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/requests");
              if (!result.requests.length) list.append(make("p", "No pending requests."));
              for (const request of result.requests) {
                const item = make("div", undefined, "phase164-request");
                item.append(make("span", request.username + " · " + request.createdAt));
                for (const decision of ["approved", "rejected"]) {
                  const action = make("button", decision === "approved" ? "Approve" : "Reject");
                  action.type = "button";
                  action.addEventListener("click", async () => {
                    action.disabled = true;
                    try {
                      await api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/requests/" + encodeURIComponent(request.requestId) + "/decision", { method: "POST", body: JSON.stringify({ decision }) });
                      await refresh();
                    } catch (error) { status.textContent = error.message || "Could not update request."; action.disabled = false; }
                  });
                  item.append(action);
                }
                list.append(item);
              }
            } catch (error) { status.textContent = error.message || "Could not load requests."; }
            finally { button.disabled = false; }
          });
          row.append(button, list); admin.append(row);
        }
        if (!groups.length) memberships.append(make("p", "You have not joined any communities."));
        for (const group of groups) {
          const row = make("article", undefined, "phase164-card");
          row.append(make("strong", group.name), make("p", group.myRole === "admin" ? "Administrator" : "Member"));
          const leave = make("button", "Leave community");
          leave.type = "button";
          leave.addEventListener("click", async () => {
            if (!window.confirm("Leave " + group.name + "?")) return;
            leave.disabled = true;
            try {
              await api()("/api/community-engagement/" + encodeURIComponent(group.id) + "/leave", { method: "DELETE" });
              await window.WaltajjiiLoadGroups?.();
              await refresh();
            } catch (error) { status.textContent = error.message || "Could not leave community."; leave.disabled = false; }
          });
          row.append(leave); memberships.append(row);
        }
        status.textContent = "Community request information updated.";
      } catch (error) { status.textContent = error.message || "Community engagement is temporarily unavailable."; }
    }
    window.addEventListener("waltajjii:groups-updated", refresh);
    await refresh();
  }
  window.addEventListener("waltajjii:session", () => { active = true; if (active) load(); });
  if (document.readyState !== "loading" && window.WaltajjiiApi) load();
})();
