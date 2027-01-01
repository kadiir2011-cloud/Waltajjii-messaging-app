/* Phase 228: fast, accessible search and focus controls for the active direct conversation.
 * Operates only on messages already rendered by the existing messaging client.
 * It does not alter, persist, transmit, or delete message data.
 */
"use strict";
(() => {
  const READY = "phase228ConversationToolsReady";
  const init = () => {
    if (document.documentElement.dataset[READY] === "true") return;
    const messages = document.getElementById("messages");
    if (!messages || !messages.parentNode) return;
    document.documentElement.dataset[READY] = "true";

    const toolbar = document.createElement("section");
    toolbar.className = "wt-phase228-tools";
    toolbar.setAttribute("aria-label", "Find and filter messages in this conversation");
    toolbar.innerHTML = `
      <label class="wt-phase228-search-label" for="wt-phase228-search">Find in this conversation</label>
      <div class="wt-phase228-controls">
        <input id="wt-phase228-search" type="search" maxlength="120" autocomplete="off" placeholder="Search loaded messages…" aria-describedby="wt-phase228-count">
        <select id="wt-phase228-filter" aria-label="Filter messages">
          <option value="all">All messages</option>
          <option value="sent">Sent by me</option>
          <option value="received">Received</option>
        </select>
        <button type="button" class="wt-phase228-clear">Clear</button>
        <button type="button" class="wt-phase228-latest">↓ Latest</button>
      </div>
      <p id="wt-phase228-count" class="wt-phase228-count" role="status" aria-live="polite">Showing all loaded messages.</p>`;
    messages.parentNode.insertBefore(toolbar, messages);
    const search = toolbar.querySelector("#wt-phase228-search");
    const filter = toolbar.querySelector("#wt-phase228-filter");
    const count = toolbar.querySelector("#wt-phase228-count");
    const apply = () => {
      const query = search.value.trim().toLocaleLowerCase();
      const mode = filter.value;
      const cards = Array.from(messages.querySelectorAll(":scope > .message"));
      let visible = 0;
      cards.forEach(card => {
        const mine = card.classList.contains("mine");
        const matchesText = !query || (card.textContent || "").toLocaleLowerCase().includes(query);
        const matchesMode = mode === "all" || (mode === "sent" ? mine : !mine);
        const show = matchesText && matchesMode;
        card.hidden = !show;
        if (show) visible++;
      });
      count.textContent = query || mode !== "all"
        ? visible + " of " + cards.length + " loaded messages shown."
        : cards.length + " loaded messages.";
      messages.dataset.phase228Filtered = query || mode !== "all" ? "true" : "false";
    };
    search.addEventListener("input", apply);
    filter.addEventListener("change", apply);
    toolbar.querySelector(".wt-phase228-clear").addEventListener("click", () => {
      search.value = "";
      filter.value = "all";
      apply();
      search.focus();
    });
    toolbar.querySelector(".wt-phase228-latest").addEventListener("click", () => {
      messages.scrollTo({ top: messages.scrollHeight, behavior: "smooth" });
    });
    search.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        search.value = "";
        filter.value = "all";
        apply();
        search.blur();
      }
    });
    new MutationObserver(apply).observe(messages, { childList: true, subtree: true });
    apply();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  new MutationObserver(init).observe(document.documentElement, { childList: true, subtree: true });
})();
