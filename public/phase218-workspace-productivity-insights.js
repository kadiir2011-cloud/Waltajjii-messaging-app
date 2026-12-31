/* Phase 218: private, read-only workspace productivity insights. */
"use strict";
(() => {
  const KEYS={planner:"waltajjii-phase205-planner",goals:"waltajjii-phase208-goals",focus:"waltajjii-phase211-focus-sessions"};
  const safe=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key)||"null");return value===null?fallback:value;}catch{return fallback;}};
  const collect=()=>{
    const planner=safe(KEYS.planner,{}),rawTasks=planner&&Array.isArray(planner.tasks)?planner.tasks:[];
    const tasks=rawTasks.slice(0,100).filter(t=>t&&typeof t==="object"&&typeof t.title==="string"&&t.title.trim());
    const goalsRaw=safe(KEYS.goals,[]),goals=Array.isArray(goalsRaw)?goalsRaw.slice(0,100).filter(g=>g&&typeof g==="object"&&typeof g.title==="string"&&g.title.trim()):[];
    const focus=safe(KEYS.focus,{}),sessions=focus&&Number.isInteger(focus.completed)&&focus.completed>=0?Math.min(focus.completed,99999):0;
    const done=tasks.filter(t=>t.done===true).length,open=tasks.length-done;
    const today=new Date();today.setHours(0,0,0,0);
    const overdue=tasks.filter(t=>t.done!==true&&typeof t.due==="string"&&/^\\d{4}-\\d{2}-\\d{2}$/.test(t.due)&&new Date(t.due+"T00:00:00").getTime()<today.getTime()).length;
    const goalProgress=goals.length?Math.round(goals.reduce((sum,g)=>sum+Math.min(1,Math.max(0,(Number(g.progress)||0)/(Math.max(1,Number(g.target)||1)))),0)/goals.length*100):0;
    return {tasks:tasks.length,done,open,overdue,taskRate:tasks.length?Math.round(done/tasks.length*100):0,goals:goals.length,goalProgress,goalsComplete:goals.filter(g=>(Number(g.progress)||0)>=(Math.max(1,Number(g.target)||1))).length,sessions};
  };
  const init=()=>{
    if(document.documentElement.dataset.phase218Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase218Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase218-trigger";trigger.textContent="Productivity insights";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private workspace productivity insights");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase218-dialog";dialog.setAttribute("aria-labelledby","wt-phase218-title");
    dialog.innerHTML=`<header><div><p class="wt-phase218-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase218-title">Productivity insights</h2><p>A clear snapshot of your personal workspace.</p></div><button type="button" class="wt-phase218-close" aria-label="Close productivity insights">×</button></header><section><p class="wt-phase218-privacy">Read-only summary. Data is calculated from Planner, Goals and Focus sessions already saved in this browser. Nothing is edited, uploaded or synced.</p><div class="wt-phase218-grid" aria-live="polite"><article><span>Tasks completed</span><strong data-value="done">0</strong><small data-value="taskRate">0% completion</small></article><article><span>Tasks still open</span><strong data-value="open">0</strong><small data-value="overdue">0 overdue</small></article><article><span>Goals completed</span><strong data-value="goalsComplete">0</strong><small data-value="goalProgress">0% average progress</small></article><article><span>Focus sessions</span><strong data-value="sessions">0</strong><small>Completed on this device</small></article></div><p class="wt-phase218-summary" role="status" aria-live="polite"></p><p class="wt-phase218-footnote">These figures reflect only data available in this browser. They do not represent account-wide or server activity.</p></section><footer><button type="button" class="wt-phase218-refresh">Refresh insights</button><button type="button" class="wt-phase218-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    const render=()=>{const s=collect();dialog.querySelectorAll("[data-value]").forEach(el=>{const k=el.dataset.value;el.textContent=k==="taskRate"?s.taskRate+"% completion":k==="overdue"?s.overdue+" overdue":k==="goalProgress"?s.goalProgress+"% average progress":String(s[k]);});$(".wt-phase218-summary").textContent=s.tasks+" tasks · "+s.goals+" goals · "+s.sessions+" completed focus sessions";};
    const open=()=>{render();dialog.showModal();};
    trigger.addEventListener("click",open);$(".wt-phase218-refresh").addEventListener("click",render);
    const close=()=>dialog.close();$(".wt-phase218-close").addEventListener("click",close);$(".wt-phase218-done").addEventListener("click",close);
    dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if(Object.values(KEYS).includes(e.key)&&dialog.open)render();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
