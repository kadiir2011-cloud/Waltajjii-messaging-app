/* Phase 202: user-controlled accessibility preferences. */
"use strict";
(() => {
  const KEY = "waltajjii-accessibility-v1";
  const defaults = {textSize:"normal",highContrast:false,reducedMotion:false};
  const read = () => { try { const value=JSON.parse(localStorage.getItem(KEY)||"{}"); return {...defaults,...value}; } catch { return {...defaults}; } };
  let preferences = read();
  const apply = () => {
    document.body.dataset.wtTextSize = preferences.textSize;
    document.body.dataset.wtHighContrast = String(preferences.highContrast);
    document.body.dataset.wtReducedMotion = String(preferences.reducedMotion);
  };
  const save = () => { try { localStorage.setItem(KEY,JSON.stringify(preferences)); } catch {} apply(); };
  const init = () => {
    if (document.documentElement.dataset.phase202Ready==="true") return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");
    if (!actions) return;
    document.documentElement.dataset.phase202Ready="true";
    apply();
    const trigger=document.createElement("button");
    trigger.type="button"; trigger.className="wt-phase202-trigger"; trigger.textContent="Accessibility";
    trigger.setAttribute("aria-haspopup","dialog"); trigger.setAttribute("aria-label","Open accessibility preferences");
    actions.append(trigger);
    const dialog=document.createElement("dialog");
    dialog.className="wt-phase202-dialog"; dialog.setAttribute("aria-labelledby","wt-phase202-title");
    dialog.innerHTML=`
      <header class="wt-phase202-head"><div><p class="wt-phase202-eyebrow">DISPLAY & ACCESS</p><h2 id="wt-phase202-title">Accessibility preferences</h2><p>Adjust the display to make Waltajjii more comfortable to use.</p></div><button type="button" class="wt-phase202-close" aria-label="Close accessibility preferences">×</button></header>
      <section class="wt-phase202-content">
        <fieldset><legend>Text size</legend><div class="wt-phase202-size-options"><label><input type="radio" name="wt-phase202-size" value="normal"> Standard</label><label><input type="radio" name="wt-phase202-size" value="large"> Larger</label><label><input type="radio" name="wt-phase202-size" value="largest"> Largest</label></div></fieldset>
        <label class="wt-phase202-option"><input type="checkbox" id="wt-phase202-contrast"><span><strong>High contrast</strong><small>Strengthen text, borders and focus indicators.</small></span></label>
        <label class="wt-phase202-option"><input type="checkbox" id="wt-phase202-motion"><span><strong>Reduce motion</strong><small>Limit animations and smooth scrolling.</small></span></label>
        <p class="wt-phase202-status" role="status" aria-live="polite"></p>
      </section>
      <footer class="wt-phase202-foot"><button type="button" class="wt-phase202-reset">Restore defaults</button><button type="button" class="wt-phase202-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    const sync=()=>{
      dialog.querySelectorAll('input[name="wt-phase202-size"]').forEach(input=>input.checked=input.value===preferences.textSize);
      $("#wt-phase202-contrast").checked=preferences.highContrast;
      $("#wt-phase202-motion").checked=preferences.reducedMotion;
    };
    const announce=()=>{$(".wt-phase202-status").textContent="Accessibility preferences saved on this device.";};
    trigger.addEventListener("click",()=>{sync();dialog.showModal();});
    $(".wt-phase202-close").addEventListener("click",()=>dialog.close());
    $(".wt-phase202-done").addEventListener("click",()=>dialog.close());
    dialog.querySelectorAll('input[name="wt-phase202-size"]').forEach(input=>input.addEventListener("change",()=>{preferences.textSize=input.value;save();announce();}));
    $("#wt-phase202-contrast").addEventListener("change",event=>{preferences.highContrast=event.target.checked;save();announce();});
    $("#wt-phase202-motion").addEventListener("change",event=>{preferences.reducedMotion=event.target.checked;save();announce();});
    $(".wt-phase202-reset").addEventListener("click",()=>{preferences={...defaults};save();sync();announce();});
    dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
    sync();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

/* Load the additive connectivity experience after the Phase 202 controls. */
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/phase203-connectivity-resilience.css?v=1";
  document.head.append(css);
  const script = document.createElement("script");
  script.src = "/phase203-connectivity-resilience.js?v=1";
  script.defer = true;
  document.body.append(script);
})();


/* Load the additive Phase 204 privacy controls after connectivity feedback. */
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/phase204-privacy-data-controls.css?v=1";
  document.head.append(css);
  const script = document.createElement("script");
  script.src = "/phase204-privacy-data-controls.js?v=1";
  script.defer = true;
  document.body.append(script);
})();


/* Load the Phase 205 personal planner after the privacy controls. */
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/phase205-personal-planner.css?v=1";
  document.head.append(css);
  const script = document.createElement("script");
  script.src = "/phase205-personal-planner.js?v=1";
  script.defer = true;
  document.body.append(script);
})();


/* Load the Phase 206 private reading list after the personal planner. */
(() => {
  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "/phase206-reading-list.css?v=1";
  document.head.append(css);
  const script = document.createElement("script");
  script.src = "/phase206-reading-list.js?v=1";
  script.defer = true;
  document.body.append(script);
})();


/* Load the Phase 207 private notes workspace after the reading list. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase207-private-notes.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase207-private-notes.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load the Phase 208 private goals workspace after My Notes. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase208-personal-goals.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase208-personal-goals.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load the Phase 209 private local workspace backup and restore tool. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase209-local-workspace-backup.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase209-local-workspace-backup.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 210 My Day personal workspace overview. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase210-personal-workspace-overview.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase210-personal-workspace-overview.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 211 private focus sessions after My Day. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase211-focus-sessions.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase211-focus-sessions.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 212 unified private workspace search. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase212-unified-personal-workspace.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase212-unified-personal-workspace.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 213 private weekly workspace review. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase213-weekly-workspace-review.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase213-weekly-workspace-review.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 214 read-only workspace health center. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase214-workspace-health-center.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase214-workspace-health-center.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 215 unified quick capture after workspace health. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase215-quick-capture.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase215-quick-capture.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load Phase 216 reusable private workspace templates after Quick Capture. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase216-workspace-templates.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase216-workspace-templates.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 217 private read-only workspace calendar. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase217-workspace-calendar.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase217-workspace-calendar.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 218 private, read-only workspace productivity insights. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase218-workspace-productivity-insights.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase218-workspace-productivity-insights.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 219 private goal check-ins after productivity insights. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase219-private-goal-checkins.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase219-private-goal-checkins.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 220 read-only goal check-in insights. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase220-goal-checkin-insights.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase220-goal-checkin-insights.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 221 private goal action steps after goal check-in insights. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase221-goal-action-steps.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase221-goal-action-steps.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 222 read-only goal command center after private goal action steps. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase222-goal-command-center.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase222-goal-command-center.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 223 private, read-only goal action focus after the command center. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase223-goal-action-focus.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase223-goal-action-focus.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 224 private decision journal after the goal action focus board. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase224-decision-journal.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase224-decision-journal.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 226 private daily routines after the decision journal. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase226-daily-routines.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase226-daily-routines.js?v=1";script.defer=true;document.body.append(script);
})();


/* Load Phase 227 private, read-only routine calendar and weekly insights. */
(() => {
  const css=document.createElement("link");css.rel="stylesheet";css.href="/phase227-routine-calendar-insights.css?v=1";document.head.append(css);
  const script=document.createElement("script");script.src="/phase227-routine-calendar-insights.js?v=1";script.defer=true;document.body.append(script);
})();

/* Load the combined Phases 245–248 responsive, accessible, offline-aware workspace. */
(() => {
  const css=document.createElement("link");
  css.rel="stylesheet";
  css.href="/phase245-248-next-generation-ux.css?v=1";
  document.head.append(css);
  const script=document.createElement("script");
  script.src="/phase245-248-next-generation-ux.js?v=1";
  script.defer=true;
  document.body.append(script);
})();
