/* Phase 205: private, browser-local personal planner. No server or account data is accessed. */
"use strict";
(() => {
  const KEY = "waltajjii-phase205-planner";
  const MAX_TASKS = 100;
  const MAX_NOTE_LENGTH = 3000;
  const cleanText = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const read = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
      const tasks = Array.isArray(raw.tasks) ? raw.tasks.slice(0, MAX_TASKS).map(item => {
        if (!item || typeof item !== "object") return null;
        const title = cleanText(item.title, 120);
        if (!title) return null;
        return {
          id: cleanText(item.id, 80) || "task-" + Math.random().toString(36).slice(2),
          title,
          due: /^\d{4}-\d{2}-\d{2}$/.test(item.due || "") ? item.due : "",
          priority: ["low", "normal", "high"].includes(item.priority) ? item.priority : "normal",
          done: item.done === true,
          createdAt: Number.isFinite(Number(item.createdAt)) ? Number(item.createdAt) : Date.now()
        };
      }).filter(Boolean) : [];
      return { tasks, notes: cleanText(raw.notes, MAX_NOTE_LENGTH) };
    } catch { return { tasks: [], notes: "" }; }
  };
  let state = read();
  let filter = "open";
  let dialog;
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch { return false; }
  };
  const init = () => {
    if (document.documentElement.dataset.phase205Ready === "true") return;
    const actions = document.querySelector(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase205Ready = "true";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "wt-phase205-trigger";
    trigger.textContent = "My Planner";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-label", "Open personal planner");
    actions.append(trigger);

    dialog = document.createElement("dialog");
    dialog.className = "wt-phase205-dialog";
    dialog.setAttribute("aria-labelledby", "wt-phase205-title");
    dialog.innerHTML = `
      <header class="wt-phase205-head">
        <div><p class="wt-phase205-eyebrow">YOUR PERSONAL WORKSPACE</p><h2 id="wt-phase205-title">My Planner</h2><p>Keep a short task list and private notes close at hand.</p></div>
        <button type="button" class="wt-phase205-close" aria-label="Close planner">×</button>
      </header>
      <section class="wt-phase205-content">
        <p class="wt-phase205-privacy"><strong>Private by design:</strong> tasks and notes are saved only in this browser on this device. They are not synced to your account or sent to Waltajjii servers.</p>
        <form class="wt-phase205-form">
          <label for="wt-phase205-task">New task</label>
          <input id="wt-phase205-task" name="task" maxlength="120" required placeholder="What would you like to do?">
          <div class="wt-phase205-fields">
            <label>Due date<input type="date" name="due"></label>
            <label>Priority<select name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></label>
          </div>
          <button type="submit">Add task</button>
        </form>
        <div class="wt-phase205-list-head"><h3>Tasks</h3><div class="wt-phase205-filters" role="group" aria-label="Filter tasks"><button type="button" data-filter="open" aria-pressed="true">Open</button><button type="button" data-filter="all" aria-pressed="false">All</button><button type="button" data-filter="done" aria-pressed="false">Done</button></div></div>
        <p class="wt-phase205-summary" aria-live="polite"></p>
        <ul class="wt-phase205-list" aria-label="Planner tasks"></ul>
        <div class="wt-phase205-list-actions"><button type="button" class="wt-phase205-clear secondary">Clear completed</button><button type="button" class="wt-phase205-export secondary">Export planner</button></div>
        <label class="wt-phase205-notes-label" for="wt-phase205-notes">Private notes</label>
        <textarea id="wt-phase205-notes" maxlength="3000" rows="5" placeholder="Capture an idea, reminder or short note..."></textarea>
        <p class="wt-phase205-status" role="status" aria-live="polite"></p>
      </section>
      <footer class="wt-phase205-foot"><button type="button" class="wt-phase205-done">Done</button></footer>`;
    document.body.append(dialog);
    const $ = selector => dialog.querySelector(selector);
    const list = $(".wt-phase205-list");
    const status = $(".wt-phase205-status");
    const announce = message => { status.textContent = message; };
    const persist = message => announce(save() ? message : "Browser storage is unavailable; changes may not persist after this session.");
    const render = () => {
      const openCount = state.tasks.filter(task => !task.done).length;
      const doneCount = state.tasks.length - openCount;
      $(".wt-phase205-summary").textContent = openCount + " open · " + doneCount + " completed";
      dialog.querySelectorAll("[data-filter]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
      list.replaceChildren();
      const priorityRank = { high: 0, normal: 1, low: 2 };
      const tasks = state.tasks.filter(task => filter === "all" || (filter === "done" ? task.done : !task.done))
        .slice().sort((a, b) => Number(a.done) - Number(b.done) || priorityRank[a.priority] - priorityRank[b.priority] || (a.due || "9999").localeCompare(b.due || "9999") || a.createdAt - b.createdAt);
      if (!tasks.length) {
        const empty = document.createElement("li");
        empty.className = "wt-phase205-empty";
        empty.textContent = filter === "done" ? "No completed tasks yet." : filter === "all" ? "Your planner is empty. Add a task above." : "You are all caught up. Add a task whenever you need one.";
        list.append(empty);
      }
      tasks.forEach(task => {
        const item = document.createElement("li");
        item.className = "wt-phase205-task" + (task.done ? " is-done" : "");
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox"; checkbox.checked = task.done;
        checkbox.setAttribute("aria-label", (task.done ? "Reopen " : "Complete ") + task.title);
        checkbox.addEventListener("change", () => { task.done = checkbox.checked; persist(task.done ? "Task completed." : "Task reopened."); render(); });
        const title = document.createElement("span"); title.className = "wt-phase205-task-title"; title.textContent = task.title;
        label.append(checkbox, title);
        const meta = document.createElement("small");
        meta.textContent = [task.priority[0].toUpperCase() + task.priority.slice(1) + " priority", task.due ? "Due " + task.due : ""].filter(Boolean).join(" · ");
        const remove = document.createElement("button");
        remove.type = "button"; remove.className = "wt-phase205-remove secondary"; remove.textContent = "Remove";
        remove.setAttribute("aria-label", "Remove task " + task.title);
        remove.addEventListener("click", () => { state.tasks = state.tasks.filter(entry => entry.id !== task.id); persist("Task removed."); render(); });
        item.append(label, meta, remove); list.append(item);
      });
      $(".wt-phase205-clear").disabled = doneCount === 0;
    };
    $(".wt-phase205-form").addEventListener("submit", event => {
      event.preventDefault();
      const form = event.currentTarget;
      const title = cleanText(form.elements.task.value, 120);
      if (!title) { form.elements.task.focus(); return; }
      if (state.tasks.length >= MAX_TASKS) { announce("The planner is limited to 100 tasks. Remove an item before adding another."); return; }
      state.tasks.push({
        id: "task-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
        title,
        due: /^\d{4}-\d{2}-\d{2}$/.test(form.elements.due.value) ? form.elements.due.value : "",
        priority: ["low", "normal", "high"].includes(form.elements.priority.value) ? form.elements.priority.value : "normal",
        done: false, createdAt: Date.now()
      });
      form.reset(); persist("Task added."); render(); form.elements.task.focus();
    });
    dialog.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => { filter = button.dataset.filter; render(); }));
    $(".wt-phase205-clear").addEventListener("click", () => {
      if (!state.tasks.some(task => task.done)) return;
      if (!window.confirm("Remove all completed tasks from this browser's planner?")) return;
      state.tasks = state.tasks.filter(task => !task.done); persist("Completed tasks cleared."); render();
    });
    $("#wt-phase205-notes").value = state.notes;
    $("#wt-phase205-notes").addEventListener("change", event => {
      state.notes = cleanText(event.target.value, MAX_NOTE_LENGTH);
      persist("Private notes saved on this device.");
    });
    $(".wt-phase205-export").addEventListener("click", () => {
      try {
        state.notes = cleanText($("#wt-phase205-notes").value, MAX_NOTE_LENGTH);
        save();
        const payload = { format: "waltajjii-personal-planner", version: 1, exportedAt: new Date().toISOString(), notice: "Browser-local planner data only; not account or server data.", planner: state };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob), anchor = document.createElement("a");
        anchor.href = url; anchor.download = "waltajjii-personal-planner.json";
        document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
        announce("Planner export prepared.");
      } catch { announce("The browser could not prepare the planner export."); }
    });
    const close = () => dialog.close();
    trigger.addEventListener("click", () => { state = read(); $("#wt-phase205-notes").value = state.notes; render(); announce(""); dialog.showModal(); });
    $(".wt-phase205-close").addEventListener("click", close);
    $(".wt-phase205-done").addEventListener("click", close);
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    window.addEventListener("storage", event => { if (event.key === KEY && !dialog.open) state = read(); });
    render();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
