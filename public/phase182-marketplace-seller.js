"use strict";

(() => {
  const page = document.getElementById("wt-marketplace-page");
  if (!page || page.dataset.sellerInitialized === "true") return;
  page.dataset.sellerInitialized = "true";

  const toggle = page.querySelector("#wt-marketplace-seller-toggle");
  const panel = page.querySelector("#wt-marketplace-seller-panel");
  const form = page.querySelector("#wt-marketplace-seller-form");
  const status = page.querySelector("#wt-marketplace-seller-status");
  const mine = page.querySelector("#wt-marketplace-my-listings");
  const queuePanel = page.querySelector("#wt-marketplace-moderation-panel");
  const queue = page.querySelector("#wt-marketplace-moderation-queue");
  const browseCategory = page.querySelector("#wt-marketplace-category");
  const browseLocation = page.querySelector("#wt-marketplace-location");
  const sellerCategory = form?.elements.categoryId;
  const sellerLocation = form?.elements.locationId;
  let token = null;
  let categories = [];

  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };
  const say = (message, kind = "info") => {
    if (!status) return;
    status.textContent = message;
    status.dataset.kind = kind;
  };
  const api = async (url, options = {}) => {
    const headers = { Accept: "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = "Bearer " + token;
    if (options.body) headers["Content-Type"] = "application/json";
    const response = await fetch(url, { ...options, headers, cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "Marketplace request failed.");
      error.status = response.status;
      throw error;
    }
    return payload;
  };
  const money = listing => {
    if (listing.priceType === "free") return "Free";
    if (listing.priceType === "contact") return "Contact seller";
    if (listing.priceType === "barter") return "Barter";
    const amount = Number(listing.priceMinor);
    return Number.isSafeInteger(amount) ? (amount / 100).toFixed(2) + " " + (listing.currencyCode || "ETB") : "Price not set";
  };

  async function loadCategories() {
    try {
      const categoryData = await api("/api/marketplace/catalog/categories");
      categories = Array.isArray(categoryData.categories) ? categoryData.categories : [];
      const currentBrowse = browseCategory?.value || "";
      const currentSeller = sellerCategory?.value || "";
      if (browseCategory) {
        browseCategory.replaceChildren(make("option", "All approved categories"));
        browseCategory.options[0].value = "";
        categories.forEach(category => {
          const option = make("option", category.labels.en || category.slug);
          option.value = String(category.id);
          browseCategory.append(option);
        });
        browseCategory.value = currentBrowse;
      }
      if (sellerCategory) {
        sellerCategory.replaceChildren(make("option", "Choose an approved category"));
        sellerCategory.options[0].value = "";
        categories.forEach(category => {
          const option = make("option", category.labels.en || category.slug);
          option.value = String(category.id);
          sellerCategory.append(option);
        });
        sellerCategory.value = currentSeller;
        sellerCategory.disabled = categories.length === 0;
      }
      return true;
    } catch (error) {
      say("Marketplace categories could not be loaded. Use Retry to try again.", "error");
      return false;
    }
  }

  function locationRetryButton(select, label) {
    if (!select) return null;
    const button = make("button", label, "wt-marketplace-secondary");
    button.type = "button";
    button.hidden = true;
    button.addEventListener("click", loadLocations);
    select.insertAdjacentElement("afterend", button);
    return button;
  }

  const browseLocationRetry = locationRetryButton(browseLocation, "Retry loading locations");
  const sellerLocationRetry = locationRetryButton(sellerLocation, "Retry seller locations");

  async function loadLocations() {
    const retries = [browseLocationRetry, sellerLocationRetry].filter(Boolean);
    retries.forEach(button => { button.hidden = true; button.disabled = true; });
    try {
      const locationData = await api("/api/marketplace/catalog/locations");
      const locations = Array.isArray(locationData.locations) ? locationData.locations : [];
      if (sellerLocation) {
        const currentLocation = sellerLocation.value;
        sellerLocation.replaceChildren(make("option", "Choose a location (optional)"));
        sellerLocation.options[0].value = "";
        locations.forEach(location => {
          const option = make("option", location.path || location.name);
          option.value = String(location.id);
          sellerLocation.append(option);
        });
        const other = make("option", "Other locality / not listed");
        other.value = "__other__";
        sellerLocation.append(other);
        sellerLocation.value = currentLocation;
        sellerLocation.disabled = false;
      }
      if (browseLocation) {
        const currentBrowseLocation = browseLocation.value;
        browseLocation.replaceChildren(make("option", locations.length ? "All verified locations" : "No verified locations available yet"));
        browseLocation.options[0].value = "";
        locations.forEach(location => {
          const option = make("option", location.path || location.name);
          option.value = String(location.id);
          browseLocation.append(option);
        });
        browseLocation.value = currentBrowseLocation;
        browseLocation.disabled = locations.length === 0;
      }
      return true;
    } catch (error) {
      if (browseLocation) {
        browseLocation.disabled = true;
        browseLocation.replaceChildren(make("option", "Locations unavailable — retry"));
        browseLocation.options[0].value = "";
      }
      if (sellerLocation) {
        sellerLocation.replaceChildren(make("option", "Choose a location (optional)"));
        sellerLocation.options[0].value = "";
        const other = make("option", "Other locality / not listed");
        other.value = "__other__";
        sellerLocation.append(other);
        sellerLocation.disabled = false;
      }
      retries.forEach(button => { button.hidden = false; });
      say("Marketplace locations could not be loaded. You can retry, or enter another locality.", "error");
      return false;
    } finally {
      retries.forEach(button => { button.disabled = false; });
    }
  }

  async function loadCatalog() {
    await Promise.allSettled([loadCategories(), loadLocations()]);
  }

  function renderMine(listings) {
    mine.replaceChildren();
    if (!listings.length) {
      mine.append(make("p", "You have not created any Marketplace listings yet.", "wt-marketplace-empty"));
      return;
    }
    listings.forEach(listing => {
      const card = make("article", null, "wt-marketplace-card");
      card.append(make("h4", listing.title), make("p", money(listing), "wt-marketplace-price"));
      (listing.media || []).forEach(item => card.append(make("p", item.fileName + " · " + item.kind + " · " + item.moderationState, "wt-marketplace-meta")));
      card.append(make("p", "Status: " + listing.status + " · Moderation: " + listing.moderationState, "wt-marketplace-meta"));
      const actions = make("div", null, "wt-marketplace-seller-actions");
      if (["draft", "paused"].includes(listing.status) && !listing.deletedAt) {
        const submit = make("button", "Submit for moderation");
        submit.type = "button";
        submit.addEventListener("click", async () => {
          try {
            await api("/api/marketplace/my/listings/" + encodeURIComponent(listing.id) + "/submit", { method: "POST", body: "{}" });
            say("Listing submitted for administrator review.", "success");
            await loadMine();
          } catch (error) { say(error.message, "error"); }
        });
        actions.append(submit);
      }
      if (listing.status === "active") {
        const pause = make("button", "Pause listing", "wt-marketplace-secondary");
        pause.type = "button";
        pause.addEventListener("click", async () => {
          try {
            await api("/api/marketplace/my/listings/" + encodeURIComponent(listing.id) + "/pause", { method: "POST", body: "{}" });
            say("Listing paused.", "success");
            await loadMine();
          } catch (error) { say(error.message, "error"); }
        });
        actions.append(pause);
      }
      if (!["removed", "sold"].includes(listing.status)) {
        const remove = make("button", "Remove", "wt-marketplace-secondary");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Remove this listing?")) return;
          try {
            await api("/api/marketplace/my/listings/" + encodeURIComponent(listing.id), { method: "DELETE" });
            say("Listing removed.", "success");
            await loadMine();
          } catch (error) { say(error.message, "error"); }
        });
        actions.append(remove);
      }
      card.append(actions);
      mine.append(card);
    });
  }

  async function loadMine() {
    if (!token) return;
    try {
      const data = await api("/api/marketplace/my/listings");
      renderMine(Array.isArray(data.listings) ? data.listings : []);
    } catch (error) {
      mine.replaceChildren(make("p", error.message, "wt-marketplace-error"));
    }
  }

  async function loadModeration() {
    if (!token || !queuePanel) return;
    try {
      const data = await api("/api/marketplace/moderation/queue");
      queuePanel.hidden = false;
      queue.replaceChildren();
      const listings = Array.isArray(data.listings) ? data.listings : [];
      if (!listings.length) queue.append(make("p", "The Marketplace moderation queue is clear.", "wt-marketplace-empty"));
      listings.forEach(listing => {
        const card = make("article", null, "wt-marketplace-card");
        card.append(make("h4", listing.title), make("p", listing.description || "No description supplied."));
        const actions = make("div", null, "wt-marketplace-seller-actions");
        for (const [label, action] of [["Approve", "approve"], ["Reject", "reject"], ["Hide", "hide"], ["Remove", "remove"]]) {
          const button = make("button", label, action === "approve" ? "" : "wt-marketplace-secondary");
          button.type = "button";
          button.addEventListener("click", async () => {
            const reason = window.prompt("Add a moderation note (required for the audit trail):", "Reviewed by administrator");
            if (reason === null) return;
            try {
              await api("/api/marketplace/moderation/listings/" + encodeURIComponent(listing.id) + "/decision", {
                method: "POST", body: JSON.stringify({ action, reason })
              });
              say("Marketplace moderation decision saved.", "success");
              await loadModeration();
            } catch (error) { say(error.message, "error"); }
          });
          actions.append(button);
        }
        card.append(actions);
        queue.append(card);
      });
    } catch (error) {
      if (error.status === 403) {
        queuePanel.hidden = true;
        return;
      }
      queuePanel.hidden = true;
    }
  }

  toggle?.addEventListener("click", async () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) {
      if (!token) {
        say("Please log in to create or manage Marketplace listings.", "warning");
        return;
      }
      await loadCatalog();
      await Promise.all([loadMine(), loadModeration()]);
    }
  });

  form?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!token) { say("Please log in to create a Marketplace listing.", "error"); return; }
    const values = new FormData(form);
    const priceType = String(values.get("priceType") || "");
    const priceText = String(values.get("priceEtb") || "").trim();
    let priceMinor = null;
    if (["fixed", "negotiable"].includes(priceType)) {
      const amount = Number(priceText);
      if (!priceText || !Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
        say("Enter a valid non-negative ETB price.", "error");
        return;
      }
      priceMinor = Math.round(amount * 100);
    }
    const filesToUpload = form.elements.listingMedia?.files ? Array.from(form.elements.listingMedia.files) : [];
    const payload = {
      title: String(values.get("title") || ""),
      description: String(values.get("description") || ""),
      categoryId: Number(values.get("categoryId")),
      condition: String(values.get("condition") || ""),
      priceType,
      priceMinor,
      locationId: String(values.get("locationId") || "") === "__other__" ? null : (String(values.get("locationId") || "") || null),
      otherLocality: String(values.get("locationId") || "") === "__other__" ? String(values.get("otherLocality") || "").trim() : ""
    };
    if (String(values.get("locationId") || "") === "__other__" && !payload.otherLocality) { say("Enter the locality name when choosing Other locality.", "error"); return; }
    try {
      const data = await api("/api/marketplace/listings", { method: "POST", body: JSON.stringify(payload) });
      if (filesToUpload.length) {
        const uploadForm = new FormData(); filesToUpload.forEach(file => uploadForm.append("media", file));
        const uploadResponse = await fetch("/api/marketplace/my/listings/" + encodeURIComponent(data.listing.id) + "/media", { method:"POST", headers:{Authorization:"Bearer "+token,Accept:"application/json"}, body:uploadForm, cache:"no-store" });
        const uploadResult = await uploadResponse.json().catch(() => ({}));
        if (!uploadResponse.ok) throw new Error(uploadResult.error || "Listing saved, but attachments could not be uploaded.");
      }
      form.reset();
      say(data.message || "Listing saved as a draft. Submit it for review when ready.", "success");
      await loadMine();
    } catch (error) { say(error.message, "error"); }
  });

  window.addEventListener("waltajjii:session", event => {
    token = typeof event.detail?.token === "string" ? event.detail.token : null;
    if (toggle) toggle.textContent = token ? "Seller tools" : "Seller tools · Log in required";
    if (token) {
      loadCatalog();
      loadMine();
      loadModeration();
    } else {
      mine.replaceChildren(make("p", "Log in to view your Marketplace listings.", "wt-marketplace-empty"));
      if (queuePanel) queuePanel.hidden = true;
    }
  });

  loadCatalog();
})();
