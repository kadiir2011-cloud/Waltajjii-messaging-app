/* Phase 213: private weekly review assembled from existing browser-local workspace data. */
"use strict";
(() => {
  const KEYS={planner:"waltajjii-phase205-planner",reading:"waltajjii-phase206-reading-list",notes:"waltajjii-phase207-notes",goals:"waltajjii-phase208-goals",focus:"waltajjii-phase211-focus-sessions"};
  const read=(key,fallback)=>{try{const value=JSON.parse(localStorage.getItem(key)||"null");return value??fallback;}catch{return fallback;}};
  const dateKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const snapshot=()=>{
    const planner=read(KEYS.planner,{tasks:[]}),tasks=Array.isArray(planner?.tasks)?planner.tasks.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const reading=read(KEYS.reading,[]),links=Array.isArray(reading)?reading.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const notes=read(KEYS.notes,[]),noteItems=Array.isArray(notes)?notes.filter(x=>x&&typeof x==="object").slice(0,200):[];
    const goals=read(KEYS.goals,[]),goalItems=Array.isArray(goals)?goals.filter(x=>x&&typeof x==="object").slice(0,100):[];
    const focus=read(KEYS.focus,{}),completed=Number.isInteger(focus?.completed)&&focus.completed>0?Math.min(focus.completed,99999):0;
    const today=new Date(),start=new Date(today.getFullYear(),today.getMonth(),today.getDate());start.setDate(start.getDate()-6);
    const end=new Date(today.getFullYear(),today.getMonth(),today.getDate());end.setDate(end.getDate()+7);
    const startKey=dateKey(start),endKey=dateKey(end),todayKey=dateKey(today);
    const open=tasks.filter(x=>x.done!==true);
    const dueSoon=open.filter(x=>/^\\d{4}-\\d{2}-\\d{2}$/.test(x.due||"")&&x.due>=todayKey&&x.due<endKey).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,12);
    const overdue=open.filter(x=>/^\\d{4}-\\d{2}-\\d{2}$/.test(x.due||"")&&x.due<todayKey).length;
    const completedGoals=goalItems.filter(x=>Number(x.progress)>=Math.max(1,Number(x.target)||1)).length;
    const createdThisWeek=tasks.filter(x=>Number.isFinite(Number(x.createdAt))&&Number(x.createdAt)>=start.getTime()&&Number(x.createdAt)<end.getTime()).length;
    return {tasks:tasks.length,open:open.length,overdue,dueSoon,createdThisWeek,unread:links.filter(x=>x.read!==true).length,notes:noteItems.length,goals:goalItems.length,completedGoals,focus:completed,startKey,todayKey};
  };
  const init=()=>{
    if(document.documentElement.dataset.phase213Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase213Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase213-trigger";trigger.textContent="Weekly review";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open your private weekly workspace review");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase213-dialog";dialog.setAttribute("aria-labelledby","wt-phase213-title");
    dialog.innerHTML=`<header><div><p class="wt-phase213-eyebrow">YOUR PERSONAL WORKSPACE</p><h2 id="wt-phase213-title">Weekly review</h2><p>A simple check-in across your private planning tools.</p></div><button type="button" class="wt-phase213-close" aria-label="Close weekly review">×</button></header><section><p class="wt-phase213-privacy">Calculated on this device from your existing local workspace data. This review does not edit, upload or share your records.</p><p class="wt-phase213-period"></p><div class="wt-phase213-metrics" aria-live="polite"></div><h3>Coming up</h3><ul class="wt-phase213-agenda" aria-label="Tasks due in the next seven days"></ul><p class="wt-phase213-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase213-refresh">Refresh review</button><button type="button" class="wt-phase213-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),metrics=$(".wt-phase213-metrics"),agenda=$(".wt-phase213-agenda"),status=$(".wt-phase213-status");
    const openWorkspace=target=>{dialog.close();const button=[...document.querySelectorAll(".wt-dashboard-topbar-actions button")].find(x=>x!==trigger&&x.textContent.trim()===target);if(button)button.click();else status.textContent=target+" is not currently available in the dashboard toolbar.";};
    const render=()=>{
      const s=snapshot();metrics.replaceChildren();agenda.replaceChildren();
      $(".wt-phase213-period").textContent="Last 7 days · "+s.startKey+" to "+s.todayKey;
      const cards=[["Open tasks",s.open,"My Planner"],["Overdue",s.overdue,"My Planner"],["Tasks added this week",s.createdThisWeek,"My Planner"],["Goals completed",s.completedGoals+" / "+s.goals,"My Goals"],["Unread resources",s.unread,"My Reading List"],["Saved notes",s.notes,"My Notes"],["Focus sessions completed",s.focus,"Focus"]];
      cards.forEach(([label,value,target])=>{const card=document.createElement("article");card.className="wt-phase213-card";const number=document.createElement("strong"),caption=document.createElement("span"),link=document.createElement("button");number.textContent=String(value);caption.textContent=label;link.type="button";link.textContent="Open "+target;link.addEventListener("click",()=>openWorkspace(target));card.append(number,caption,link);metrics.append(card);});
      if(!s.dueSoon.length){const empty=document.createElement("li");empty.className="wt-phase213-empty";empty.textContent="No open tasks are due in the next seven days.";agenda.append(empty);}
      s.dueSoon.forEach(task=>{const item=document.createElement("li");const title=document.createElement("strong"),date=document.createElement("span");title.textContent=typeof task.title==="string"?task.title.slice(0,120):"Untitled task";date.textContent=task.due;item.append(title,date);agenda.append(item);});
      status.textContent="Review refreshed from your current local workspace data.";
    };
    trigger.addEventListener("click",()=>{render();dialog.showModal();});
    $(".wt-phase213-refresh").addEventListener("click",render);$(".wt-phase213-close").addEventListener("click",()=>dialog.close());$(".wt-phase213-done").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
