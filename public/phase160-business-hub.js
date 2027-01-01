(() => {
  "use strict";

  const root = document.getElementById("wt-business-hub");
  if (!root) return;

  const form = root.querySelector("#wt-business-search");
  const query = root.querySelector("#wt-business-query");
  const type = root.querySelector("#wt-business-type");
  const country = root.querySelector("#wt-business-country");
  const city = root.querySelector("#wt-business-city");
  const results = root.querySelector("#wt-business-results");
  const status = root.querySelector("#wt-business-status");
  const previous = root.querySelector("#wt-business-previous");
  const next = root.querySelector("#wt-business-next");
  const pageLabel = root.querySelector("#wt-business-page");
  const application = root.querySelector("#wt-business-application");
  const applicationStatus = root.querySelector("#wt-business-application-status");
  const applicationSubmit = application.querySelector('button[type="submit"]');
  const detail = root.querySelector("#wt-business-detail");
  const detailClose = root.querySelector("#wt-business-detail-close");
  const directoryHeading = root.querySelector("#wt-business-directory-heading");
  let accessToken = null;
  let offset = 0;
  let total = 0;
  const pageSize = 12;
  let requestController = null;
  let detailController = null;
  let detailTrigger = null;
  let applicationController = null;
  let sessionVersion = 0;

  const api = async (url, options = {}) => {
    if (typeof window.WaltajjiiApi === "function") {
      return window.WaltajjiiApi(url, options);
    }
    if (!accessToken) throw new Error("Please log in to use the Business Hub.");
    const headers = { Accept: "application/json", ...(options.headers || {}), Authorization: "Bearer " + accessToken };
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch(url, { ...options, headers, cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
    return payload;
  };

  const setStatus = (message, kind = "info") => {
    status.textContent = message;
    status.dataset.kind = kind;
  };

  const element = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };

  const focusDetailHeading = message => {
    const heading = element("h3", "", message);
    heading.id = "wt-business-detail-heading";
    heading.tabIndex = -1;
    detail.setAttribute("aria-labelledby", heading.id);
    // Keep the close control after the focused heading in forward tab order.
    detail.append(heading, detailClose);
    heading.focus();
  };

  const showDetail = async (organization, trigger) => {
    if (detailController) detailController.abort();
    const controller = new AbortController();
    detailController = controller;
    detailTrigger = trigger;
    detail.replaceChildren(detailClose);
    detail.hidden = false;
    focusDetailHeading("Loading organization details…");
    try {
      const data = await api("/api/organizations/" + encodeURIComponent(organization.id), { signal: controller.signal });
      if (!accessToken || detail.hidden || controller.signal.aborted || detailController !== controller) return;
      const item = data.organization;
      detail.replaceChildren(detailClose);
      focusDetailHeading(item.name);
      detail.append(element("p", "wt-business-detail-type", item.type));
      if (item.description) detail.append(element("p", "", item.description));
      const location = [item.city, item.country].filter(Boolean).join(", ");
      if (location) detail.append(element("p", "", location));
      if (item.website) {
        const link = element("a", "", item.website);
        link.href = item.website;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        detail.append(link);
      }
      if (item.publicEmail) {
        const email = element("a", "", item.publicEmail);
        email.href = "mailto:" + item.publicEmail;
        detail.append(email);
      }
      detail.append(element("p", "wt-business-verified", "Verified organization"));
    } catch (error) {
      if (error.name !== "AbortError" && !controller.signal.aborted && detailController === controller && !detail.hidden && accessToken) {
        detail.replaceChildren(detailClose);
        focusDetailHeading("Organization details unavailable");
        detail.append(element("p", "wt-business-error", error.message));
      }
    }
  };

  const closeDetail = ({ restoreFocus = true } = {}) => {
    if (detailController) detailController.abort();
    detail.hidden = true;
    if (restoreFocus) {
      const target = detailTrigger && detailTrigger.isConnected ? detailTrigger : directoryHeading;
      target.focus();
    }
    detailTrigger = null;
  };

  const renderOrganizations = organizations => {
    results.replaceChildren();
    if (!organizations.length) {
      results.append(element("p", "wt-business-empty", "No verified organizations match these filters yet."));
      return;
    }
    organizations.forEach(organization => {
      const card = element("article", "wt-business-card");
      card.append(element("h3", "", organization.name));
      card.append(element("span", "wt-business-type", organization.type));
      if (organization.description) card.append(element("p", "", organization.description));
      const location = [organization.city, organization.country].filter(Boolean).join(", ");
      if (location) card.append(element("p", "wt-business-location", location));
      const button = element("button", "wt-business-detail-button", "View organization");
      button.type = "button";
      button.setAttribute("aria-label", "View details for " + organization.name);
      button.addEventListener("click", () => showDetail(organization, button));
      card.append(button);
      results.append(card);
    });
  };

  const loadDirectory = async () => {
    if (!accessToken && typeof window.WaltajjiiApi !== "function") {
      setStatus("Log in to search verified organizations.", "warning");
      results.replaceChildren();
      previous.disabled = true;
      next.disabled = true;
      return;
    }
    if (requestController) requestController.abort();
    requestController = new AbortController();
    const controller = requestController;
    setStatus("Loading verified organizations…");
    results.setAttribute("aria-busy", "true");
    const params = new URLSearchParams({
      q: query.value.trim(),
      type: type.value,
      country: country.value.trim(),
      city: city.value.trim(),
      limit: String(pageSize),
      offset: String(offset)
    });
    try {
      const data = await api("/api/organizations?" + params.toString(), { signal: controller.signal });
      if (controller.signal.aborted) return;
      total = Number(data.pagination?.total) || 0;
      renderOrganizations(Array.isArray(data.organizations) ? data.organizations : []);
      const first = total ? offset + 1 : 0;
      const last = Math.min(offset + pageSize, total);
      pageLabel.textContent = total ? first + "–" + last + " of " + total : "0 results";
      previous.disabled = offset === 0;
      next.disabled = !data.pagination?.hasMore;
      setStatus(total + (total === 1 ? " verified organization found." : " verified organizations found."), "success");
    } catch (error) {
      if (error.name !== "AbortError") {
        results.replaceChildren(element("p", "wt-business-error", error.message));
        setStatus(error.message, "error");
        previous.disabled = true;
        next.disabled = true;
      }
    } finally {
      if (requestController === controller) {
        results.removeAttribute("aria-busy");
        requestController = null;
      }
    }
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    offset = 0;
    loadDirectory();
  });
  form.addEventListener("reset", () => {
    window.setTimeout(() => { offset = 0; loadDirectory(); }, 0);
  });
  previous.addEventListener("click", () => {
    offset = Math.max(0, offset - pageSize);
    loadDirectory();
  });
  next.addEventListener("click", () => {
    offset += pageSize;
    loadDirectory();
  });
  detailClose.addEventListener("click", () => closeDetail());

  application.addEventListener("submit", async event => {
    event.preventDefault();
    if (!application.reportValidity()) return;
    if (applicationController) applicationController.abort();
    const controller = new AbortController();
    applicationController = controller;
    const requestSession = sessionVersion;
    const data = Object.fromEntries(new FormData(application).entries());
    applicationSubmit.disabled = true;
    application.setAttribute("aria-busy", "true");
    applicationStatus.textContent = "Submitting your application…";
    applicationStatus.dataset.kind = "info";
    try {
      const result = await api("/api/organizations/applications", {
        method: "POST",
        body: JSON.stringify(data),
        signal: controller.signal
      });
      if (controller.signal.aborted || requestSession !== sessionVersion) return;
      application.reset();
      applicationStatus.textContent = "Application #" + result.organization.id + " submitted. Its status is pending administrator review.";
      applicationStatus.dataset.kind = "success";
    } catch (error) {
      if (error.name !== "AbortError" && !controller.signal.aborted && requestSession === sessionVersion) {
        applicationStatus.textContent = error.message;
        applicationStatus.dataset.kind = "error";
      }
    } finally {
      if (applicationController === controller) {
        applicationController = null;
        applicationSubmit.disabled = false;
        application.removeAttribute("aria-busy");
      }
    }
  });

  document.querySelectorAll('a[href="#wt-business-hub"]').forEach(link => {
    link.addEventListener("click", () => {
      if (!accessToken && typeof window.WaltajjiiApi === "function") loadDirectory();
    });
  });

  window.addEventListener("waltajjii:session", event => {
    sessionVersion += 1;
    if (applicationController) applicationController.abort();
    applicationController = null;
    applicationSubmit.disabled = false;
    application.removeAttribute("aria-busy");
    accessToken = typeof event.detail?.token === "string" ? event.detail.token : null;
    offset = 0;
    if (accessToken || typeof window.WaltajjiiApi === "function") loadDirectory();
    else {
      const focusWasInHub = root.contains(document.activeElement);
      if (requestController) requestController.abort();
      closeDetail({ restoreFocus: false });
      application.reset();
      applicationStatus.textContent = "";
      applicationSubmit.disabled = false;
      application.removeAttribute("aria-busy");
      setStatus("Log in to search verified organizations.", "warning");
      results.replaceChildren();
      previous.disabled = true;
      next.disabled = true;
      pageLabel.textContent = "—";
      if (focusWasInHub) directoryHeading.focus();
    }
  });

  window.WaltajjiiBusinessHub = Object.freeze({
    refresh: () => loadDirectory()
  });
})();
