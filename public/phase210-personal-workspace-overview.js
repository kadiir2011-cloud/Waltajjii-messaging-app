/* Phase 210: private My Day overview for existing local workspace tools. */
"use strict";
(() => {
  const KEYS={planner:"waltajjii-phase205-planner",reading:"waltajjii-phase206-reading-list",notes:"waltajjii-phase207-notes",goals:"waltajjii-phase208-goals",pinned:"waltajjii-phase200-pinned"};
  const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(key)||"null");return v??fallback;}catch{return fallback;}};
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  const snapshot=()=>{
    const planner=read(KEYS.planner,{tasks:[]}),tasks=Array.isArray(planner?.tasks)?planner.tasks.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const reading=read(KEYS.reading,[]),links=Array.isArray(reading)?reading.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const notes=read(KEYS.notes,[]),noteItems=Array.isArray(notes)?notes.filter(x=>x&&typeof x==="object").slice(0,200):[];
    const goals=read(KEYS.goals,[]),goalItems=Array.isArray(goals)?goals.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const open=tasks.filter(x=>x.done!==true),date=today();
    return {open:open.length,overdue:open.filter(x=>/^\\d{4}-\\d{2}-\\d{2}$/.test(x.due||"")&&x.due<date).length,dueToday:open.filter(x=>x.due===date).length,
      unread:links.filter(x=>x.read!==true).length,notes:noteItems.length,pinnedNotes:noteItems.filter(x=>x.pinned===true).length,
      goals:goalItems.length,completedGoals:goalItems.filter(x=>Number(x.progress)>=Math.max(1,Number(x.target)||1)).length,
      pinned:Array.isArray(read(KEYS.pinned,[]))?read(KEYS.pinned,[]).length:0};
  };
  const init=()=>{
    if(document.documentElement.dataset.phase210Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase210Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase210-trigger";trigger.textContent="My Day";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open your personal workspace overview");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase210-dialog";dialog.setAttribute("aria-labelledby","wt-phase210-title");
    dialog.innerHTML=`<header><div><p class="wt-phase210-eyebrow">YOUR PERSONAL WORKSPACE</p><h2 id="wt-phase210-title">My Day</h2><p>A private overview of your planner, goals and saved resources.</p></div><button type="button" class="wt-phase210-close" aria-label="Close My Day">×</button></header><section><p class="wt-phase210-privacy">Your overview is calculated in this browser from your existing local workspace tools. No personal content is uploaded or shared.</p><div class="wt-phase210-summary" aria-live="polite"></div><h3>Open a workspace</h3><div class="wt-phase210-shortcuts"></div><p class="wt-phase210-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase210-refresh">Refresh overview</button><button type="button" class="wt-phase210-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),summary=$(".wt-phase210-summary"),shortcuts=$(".wt-phase210-shortcuts"),status=$(".wt-phase210-status");
    const cards=[
      ["Open tasks",s=>s.open,"My Planner","tasks"],["Due today",s=>s.dueToday,"My Planner","due"],["Overdue tasks",s=>s.overdue,"My Planner","overdue"],
      ["Goals completed",s=>s.completedGoals+" / "+s.goals,"My Goals","goals"],["Unread resources",s=>s.unread,"My Reading List","reading"],["Saved notes",s=>s.notes,"My Notes","notes"],["Pinned destinations",s=>s.pinned,"My workspace","pins"]
    ];
    const render=()=>{
      const s=snapshot();summary.replaceChildren();shortcuts.replaceChildren();
      cards.forEach(([label,value])=>{const article=document.createElement("article");article.className="wt-phase210-card";const strong=document.createElement("strong");strong.textContent=String(value(s));const caption=document.createElement("span");caption.textContent=label;article.append(strong,caption);summary.append(article);});
      [["My Planner","My Planner"],["My Goals","My Goals"],["My Reading List","My Reading List"],["My Notes","My Notes"],["My workspace","My workspace"]].forEach(([label,target])=>{
        const button=document.createElement("button");button.type="button";button.className="wt-phase210-shortcut";button.textContent=label;
        button.addEventListener("click",()=>{dialog.close();const match=[...document.querySelectorAll(".wt-dashboard-topbar-actions button")].find(x=>x!==trigger&&x.textContent.trim()===target);if(match)match.click();else status.textContent=target+" is not currently available in the dashboard toolbar.";});
        shortcuts.append(button);
      });
      status.textContent="Overview refreshed.";
    };
    trigger.addEventListener("click",()=>{render();dialog.showModal();});
    $(".wt-phase210-refresh").addEventListener("click",render);$(".wt-phase210-close").addEventListener("click",()=>dialog.close());$(".wt-phase210-done").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
