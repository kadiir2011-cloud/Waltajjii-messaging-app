/* Phase 199: universal command palette and personal dashboard shortcuts. */
"use strict";
(() => {
  const STORAGE = "waltajjii-phase199-ux";
  const RECENTS = "waltajjii-phase199-recents";
  const readJSON = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value && typeof value === "object" ? value : fallback; }
    catch { return fallback; }
  };
  const saveJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  const clean = value => String(value || "").replace(/\s+/g, " ").trim();
  const init = () => {
    if (document.documentElement.dataset.phase199Ready === "true") return;
    document.documentElement.dataset.phase199Ready = "true";
    const topbar = document.querySelector(".wt-dashboard-topbar");
    const quickPanel = document.getElementById("wt-dashboard-quick-panel");
    const quickGrid = quickPanel?.querySelector(".wt-dashboard-quick-grid");
    if (!topbar || !quickPanel || !quickGrid) return;

    const palette = document.createElement("dialog");
    palette.className = "wt-command-dialog";
    palette.setAttribute("aria-labelledby", "wt-command-title");
    palette.innerHTML = `
      <div class="wt-command-head">
        <div><p class="wt-command-eyebrow">WALTAJJII QUICK NAVIGATION</p><h2 id="wt-command-title">Where would you like to go?</h2></div>
        <button type="button" class="wt-command-close" aria-label="Close search">×</button>
      </div>
      <label class="wt-command-search-label" for="wt-command-query">Search features and workspaces</label>
      <input id="wt-command-query" type="search" autocomplete="off" placeholder="Try messages, calls, Marketplace, Learning…">
      <p class="wt-command-hint">Use ↑ and ↓ to move, Enter to open, Esc to close. Shortcut: Ctrl/⌘ + K.</p>
      <div class="wt-command-results" id="wt-command-results" role="listbox" aria-label="Waltajjii destinations"></div>
      <p class="wt-command-status" id="wt-command-status" role="status" aria-live="polite"></p>`;
    document.body.append(palette);
    const queryInput = palette.querySelector("#wt-command-query");
    const results = palette.querySelector("#wt-command-results");
    const status = palette.querySelector("#wt-command-status");
    let activeIndex = 0;
    let entries = [];
    let returnFocus = null;

    const collectEntries = () => {
      const selectors = [
        ".wt-sidebar a[href^='#']",
        ".wt-dashboard-feature-grid a[href^='#']",
        ".wt-dashboard-quick-grid a[href^='#']",
        ".wt-mobile-bottom-nav a[href^='#']"
      ].join(",");
      const seen = new Set();
      return [...document.querySelectorAll(selectors)].map(link => {
        const label = clean(link.getAttribute("aria-label") || link.innerText || link.textContent);
        const href = link.getAttribute("href") || "";
        const key = href + "|" + label.toLocaleLowerCase();
        if (!label || !href || seen.has(key)) return null;
        seen.add(key);
        const group = clean(link.closest(".wt-nav-group")?.querySelector("summary")?.innerText);
        return { label, href, group, link };
      }).filter(Boolean);
    };

    const closePalette = () => {
      if (typeof palette.close === "function" && palette.open) palette.close();
      else palette.removeAttribute("open");
      returnFocus?.focus?.({ preventScroll: true });
    };
    const activate = entry => {
      if (!entry) return;
      const recents = readJSON(RECENTS, []);
      const next = [entry.href + "|" + entry.label, ...recents.filter(item => item !== entry.href + "|" + entry.label)].slice(0, 6);
      saveJSON(RECENTS, next);
      closePalette();
      entry.link.click();
    };
    const render = () => {
      const query = clean(queryInput.value).toLocaleLowerCase();
      const recents = readJSON(RECENTS, []);
      const ranked = entries.map(entry => {
        const haystack = (entry.label + " " + entry.group + " " + entry.href).toLocaleLowerCase();
        const score = !query ? (recents.indexOf(entry.href + "|" + entry.label) >= 0 ? 100 - recents.indexOf(entry.href + "|" + entry.label) : 0) :
          (entry.label.toLocaleLowerCase().startsWith(query) ? 100 : entry.label.toLocaleLowerCase().includes(query) ? 60 : haystack.includes(query) ? 25 : -1);
        return { entry, score };
      }).filter(item => item.score >= 0).sort((a,b) => b.score-a.score || a.entry.label.localeCompare(b.entry.label));
      const matches = ranked.slice(0, 12);
      results.replaceChildren();
      activeIndex = 0;
      if (!matches.length) {
        const empty = document.createElement("p");
        empty.className = "wt-command-empty";
        empty.textContent = "No matching Waltajjii destination. Try another keyword.";
        results.append(empty);
      } else {
        matches.forEach(({entry}, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "wt-command-result";
          button.setAttribute("role", "option");
          button.setAttribute("aria-selected", String(index === activeIndex));
          const copy = document.createElement("span");
          copy.className = "wt-command-result-copy";
          const title = document.createElement("strong");
          title.textContent = entry.label;
          const detail = document.createElement("small");
          detail.textContent = entry.group || entry.href.replace(/^#/, "").replace(/-/g, " ");
          copy.append(title, detail);
          const arrow = document.createElement("span");
          arrow.className = "wt-command-result-arrow";
          arrow.setAttribute("aria-hidden", "true");
          arrow.textContent = "↗";
          button.append(copy, arrow);
          button.addEventListener("click", () => activate(entry));
          results.append(button);
        });
      }
      status.textContent = matches.length + (matches.length === 1 ? " destination" : " destinations") + " available";
    };
    const openPalette = () => {
      returnFocus = document.activeElement;
      entries = collectEntries();
      queryInput.value = "";
      render();
      if (typeof palette.showModal === "function") palette.showModal();
      else palette.setAttribute("open", "");
      queryInput.focus();
    };
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "wt-command-trigger";
    trigger.setAttribute("aria-label", "Open Waltajjii universal search (Control or Command plus K)");
    trigger.innerHTML = '<span aria-hidden="true">⌕</span><span>Search</span><kbd>Ctrl K</kbd>';
    topbar.insertBefore(trigger, topbar.querySelector(".wt-dashboard-topbar-actions"));
    trigger.addEventListener("click", openPalette);
    palette.querySelector(".wt-command-close").addEventListener("click", closePalette);
    palette.addEventListener("click", event => { if (event.target === palette) closePalette(); });
    queryInput.addEventListener("input", render);
    queryInput.addEventListener("keydown", event => {
      const buttons = [...results.querySelectorAll(".wt-command-result")];
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!buttons.length) return;
        activeIndex = (activeIndex + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons.forEach((button,index) => button.setAttribute("aria-selected", String(index === activeIndex)));
        buttons[activeIndex].scrollIntoView({ block: "nearest" });
      } else if (event.key === "Enter" && buttons.length) {
        event.preventDefault();
        buttons[activeIndex]?.click();
      }
    });
    document.addEventListener("keydown", event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!palette.open) openPalette();
      }
    });

    // The quick-action editor reorders and hides only the four dashboard shortcuts.
    const editor = document.createElement("dialog");
    editor.className = "wt-shortcut-dialog";
    editor.setAttribute("aria-labelledby", "wt-shortcut-title");
    editor.innerHTML = `
      <div class="wt-command-head"><div><p class="wt-command-eyebrow">YOUR DASHBOARD</p><h2 id="wt-shortcut-title">Customize quick actions</h2></div><button type="button" class="wt-command-close" aria-label="Close customization">×</button></div>
      <p class="wt-shortcut-intro">Choose which shortcuts appear and arrange them in the order you prefer. Changes are saved on this device.</p>
      <div class="wt-shortcut-list" id="wt-shortcut-list"></div>
      <div class="wt-shortcut-actions"><button type="button" class="secondary" id="wt-shortcut-reset">Restore defaults</button><button type="button" id="wt-shortcut-save">Save changes</button></div>
      <p class="wt-command-status" id="wt-shortcut-status" role="status" aria-live="polite"></p>`;
    document.body.append(editor);
    const editorList = editor.querySelector("#wt-shortcut-list");
    const shortcutStatus = editor.querySelector("#wt-shortcut-status");
    const defaults = [...quickGrid.querySelectorAll("a")].map((link,index) => ({
      key: link.getAttribute("href") + "|" + clean(link.innerText || link.textContent),
      visible: true, order: index
    }));
    const currentConfig = () => {
      const saved = readJSON(STORAGE, {});
      const savedItems = Array.isArray(saved.shortcuts) ? saved.shortcuts : [];
      const byKey = new Map(savedItems.map(item => [item.key, item]));
      return defaults.map(item => ({ ...item, ...(byKey.get(item.key) || {}) }))
        .sort((a,b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    };
    const applyConfig = config => {
      const links = [...quickGrid.querySelectorAll("a")];
      const byKey = new Map(links.map(link => [link.getAttribute("href") + "|" + clean(link.innerText || link.textContent), link]));
      config.forEach(item => {
        const link = byKey.get(item.key);
        if (!link) return;
        link.hidden = item.visible === false;
        quickGrid.append(link);
      });
    };
    let draft = currentConfig();
    applyConfig(draft);
    const renderEditor = () => {
      editorList.replaceChildren();
      draft.forEach((item,index) => {
        const link = [...quickGrid.querySelectorAll("a")].find(node => node.getAttribute("href") + "|" + clean(node.innerText || node.textContent) === item.key);
        if (!link) return;
        const row = document.createElement("div");
        row.className = "wt-shortcut-row";
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = item.visible !== false;
        checkbox.addEventListener("change", () => { item.visible = checkbox.checked; });
        const title = document.createElement("span");
        title.textContent = clean(link.innerText || link.textContent);
        label.append(checkbox,title);
        const controls = document.createElement("span");
        controls.className = "wt-shortcut-reorder";
        for (const [direction,text] of [[-1,"Move up"],[1,"Move down"]]) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "secondary";
          button.textContent = direction < 0 ? "↑" : "↓";
          button.setAttribute("aria-label", text + " " + title.textContent);
          button.disabled = index + direction < 0 || index + direction >= draft.length;
          button.addEventListener("click", () => {
            const swap = index + direction;
            [draft[index],draft[swap]] = [draft[swap],draft[index]];
            draft.forEach((entry,i) => { entry.order = i; });
            renderEditor();
          });
          controls.append(button);
        }
        row.append(label,controls);
        editorList.append(row);
      });
    };
    const openEditor = () => {
      draft = currentConfig();
      renderEditor();
      shortcutStatus.textContent = "";
      if (typeof editor.showModal === "function") editor.showModal();
      else editor.setAttribute("open", "");
    };
    const customize = document.createElement("button");
    customize.type = "button";
    customize.className = "wt-shortcut-customize";
    customize.textContent = "Customize";
    customize.setAttribute("aria-label", "Customize dashboard quick actions");
    quickPanel.querySelector("h3")?.append(customize);
    customize.addEventListener("click", openEditor);
    editor.querySelector(".wt-command-close").addEventListener("click", () => editor.close?.());
    editor.querySelector("#wt-shortcut-reset").addEventListener("click", () => {
      draft = defaults.map((item,index) => ({ ...item, order:index, visible:true }));
      renderEditor();
      shortcutStatus.textContent = "Default shortcuts restored. Save to apply them.";
    });
    editor.querySelector("#wt-shortcut-save").addEventListener("click", () => {
      if (!draft.some(item => item.visible !== false)) {
        shortcutStatus.textContent = "Keep at least one quick action visible.";
        return;
      }
      draft.forEach((item,index) => { item.order = index; });
      if (!saveJSON(STORAGE, { shortcuts:draft })) {
        shortcutStatus.textContent = "Your browser could not save these preferences. Check its storage settings.";
        return;
      }
      applyConfig(draft);
      shortcutStatus.textContent = "Your dashboard shortcuts have been saved.";
      window.setTimeout(() => editor.close?.(), 250);
    });
    editor.addEventListener("click", event => { if (event.target === editor) editor.close?.(); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once:true });
  else init();
})();
