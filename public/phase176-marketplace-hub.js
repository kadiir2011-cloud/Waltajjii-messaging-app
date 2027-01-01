"use strict";

(() => {
  const page = document.getElementById("wt-marketplace-page");
  if (!page || page.dataset.initialized === "true") return;
  page.dataset.initialized = "true";

  const form = page.querySelector("#wt-marketplace-search");
  const query = page.querySelector("#wt-marketplace-query");
  const condition = page.querySelector("#wt-marketplace-condition");
  const category = page.querySelector("#wt-marketplace-category");
  const location = page.querySelector("#wt-marketplace-location");
  const minPrice = page.querySelector("#wt-marketplace-min-price");
  const maxPrice = page.querySelector("#wt-marketplace-max-price");
  const results = page.querySelector("#wt-marketplace-results");
  const status = page.querySelector("#wt-marketplace-status");
  const previous = page.querySelector("#wt-marketplace-previous");
  const next = page.querySelector("#wt-marketplace-next");
  const pageLabel = page.querySelector("#wt-marketplace-page");
  if (!form || !results || !status) return;

  const pageSize = 12;
  let offset = 0;
  let requestController = null;
  let hasLoaded = false;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const setStatus = (message, kind = "info") => {
    status.textContent = message;
    status.dataset.kind = kind;
  };

  const money = listing => {
    if (listing.priceType === "free") return "Free";
    if (listing.priceType === "contact") return "Contact seller";
    if (listing.priceType === "barter") return "Barter";
    if (!Number.isSafeInteger(listing.priceMinor) || listing.priceMinor < 0) return "Price not provided";
    const amount = listing.priceMinor / 100;
    try {
      return new Intl.NumberFormat("en-ET", {
        style: "currency",
        currency: listing.currencyCode || "ETB",
        maximumFractionDigits: 2
      }).format(amount);
    } catch {
      return amount.toFixed(2) + " " + (listing.currencyCode || "ETB");
    }
  };

  const renderListings = listings => {
    results.replaceChildren();
    if (!listings.length) {
      results.append(make("p", "wt-marketplace-empty", "No approved listings match these filters yet."));
      return;
    }
    const language = document.getElementById("language-select")?.value || "en";
    listings.forEach(listing => {
      const card = make("article", "wt-marketplace-card");
      card.dataset.wtListingId = String(listing.id);
      card.dataset.wtPriceType = String(listing.priceType || "");
      const heading = make("h3", "wt-marketplace-card-title", listing.title || "Untitled listing");
      const price = make("p", "wt-marketplace-price", money(listing));
      const meta = make("p", "wt-marketplace-meta");
      const category = listing.category?.labels?.[language] || listing.category?.labels?.en || "Marketplace item";
      const location = listing.location?.label || "Location not specified";
      const conditionLabel = {
        new: "New", used: "Used", refurbished: "Refurbished", not_applicable: "Not applicable"
      }[listing.condition] || "Condition not specified";
      meta.textContent = [category, conditionLabel, location].join(" · ");
      const description = make("p", "wt-marketplace-description",
        listing.description || "No description provided.");
      card.append(heading, price, meta, description);
      const media = Array.isArray(listing.media) ? listing.media : [];
      if (media.length) { const gallery=make("div","wt-marketplace-media-gallery"); media.forEach(item=>{ if(item.kind==="image"){const img=make("img","wt-marketplace-media-image");img.src=item.previewUrl;img.alt=item.fileName||"Listing photograph";img.loading="lazy";gallery.append(img);} else if(item.kind==="video"){const video=make("video","wt-marketplace-media-video");video.src=item.previewUrl;video.controls=true;video.preload="metadata";video.setAttribute("aria-label",item.fileName||"Listing video");gallery.append(video);} else {const link=make("a","wt-marketplace-media-document","📄 "+(item.fileName||"View document"));link.href=item.previewUrl;link.target="_blank";link.rel="noopener noreferrer";gallery.append(link);} });card.append(gallery); }
      results.append(card);
    });
  };

  const loadListings = async () => {
    if (requestController) requestController.abort();
    const controller = new AbortController();
    requestController = controller;
    const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) });
    const text = query.value.trim();
    if (text) params.set("q", text);
    if (condition.value) params.set("condition", condition.value);
    if (category?.value) params.set("categoryId", category.value);
    if (location?.value) params.set("locationId", location.value);

    const min = minPrice.value.trim();
    const max = maxPrice.value.trim();
    if (min) {
      const amount = Number(min);
      if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
        setStatus("Enter a valid non-negative minimum price in ETB.", "error");
        return;
      }
      params.set("minPrice", String(Math.round(amount * 100)));
    }
    if (max) {
      const amount = Number(max);
      if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(Math.round(amount * 100))) {
        setStatus("Enter a valid non-negative maximum price in ETB.", "error");
        return;
      }
      params.set("maxPrice", String(Math.round(amount * 100)));
    }
    if (min && max && Number(min) > Number(max)) {
      setStatus("Minimum price cannot be greater than maximum price.", "error");
      return;
    }

    setStatus("Loading approved Marketplace listings…");
    results.setAttribute("aria-busy", "true");
    previous.disabled = true;
    next.disabled = true;
    try {
      const response = await fetch("/api/marketplace/listings?" + params.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(payload.error || "Marketplace listings could not be loaded.");
        error.status = response.status;
        throw error;
      }
      if (controller.signal.aborted || requestController !== controller) return;
      const listings = Array.isArray(payload.listings) ? payload.listings : [];
      const pagination = payload.pagination || {};
      const total = Number(pagination.total) || 0;
      renderListings(listings);
      const first = total ? offset + 1 : 0;
      const last = Math.min(offset + listings.length, total);
      pageLabel.textContent = total ? first + "–" + last + " of " + total : "0 listings";
      previous.disabled = offset === 0;
      next.disabled = pagination.hasMore !== true;
      setStatus(total + (total === 1 ? " approved listing found." : " approved listings found."), "success");
      hasLoaded = true;
    } catch (error) {
      if (error.name === "AbortError" || controller.signal.aborted) return;
      if (error.status === 404 || error.status === 503) {
        const message = "Marketplace browsing is not enabled on this deployment yet. The database catalogue and API must be activated first.";
        results.replaceChildren(make("p", "wt-marketplace-unavailable", message));
        setStatus(message, "warning");
      } else {
        results.replaceChildren(make("p", "wt-marketplace-error", error.message || "Marketplace is temporarily unavailable."));
        setStatus(error.message || "Marketplace is temporarily unavailable.", "error");
      }
      pageLabel.textContent = "—";
      previous.disabled = true;
      next.disabled = true;
    } finally {
      if (requestController === controller) {
        requestController = null;
        results.removeAttribute("aria-busy");
      }
    }
  };

  form.addEventListener("submit", event => {
    event.preventDefault();
    offset = 0;
    loadListings();
  });
  form.addEventListener("reset", () => {
    window.setTimeout(() => {
      offset = 0;
      loadListings();
    }, 0);
  });
  previous.addEventListener("click", () => {
    offset = Math.max(0, offset - pageSize);
    loadListings();
  });
  next.addEventListener("click", () => {
    offset += pageSize;
    loadListings();
  });

  const marketplaceLink = document.querySelector('[data-wt-hub-marketplace="true"]');
  marketplaceLink?.addEventListener("click", () => {
    if (!hasLoaded) loadListings();
    page.querySelector("#wt-marketplace-heading")?.focus({ preventScroll: true });
  });
  if (window.location.hash === "#wt-marketplace-page") loadListings();
})();
