/* Phase 217: read-only private workspace calendar for Planner due dates. */
"use strict";
(() => {
  const KEY="waltajjii-phase205-planner",MAX=100;
  const dateKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const parseDate=s=>{if(typeof s!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return null;const [y,m,d]=s.split("-").map(Number),v=new Date(y,m-1,d,12);return v.getFullYear()===y&&v.getMonth()===m-1&&v.getDate()===d?v:null;};
  const read=()=>{try{const raw=JSON.parse(localStorage.getItem(KEY)||"{}");if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Array.isArray(raw.tasks))return {tasks:[],invalid:localStorage.getItem(KEY)!==null};return {tasks:raw.tasks.slice(0,MAX).filter(t=>t&&typeof t==="object"&&typeof t.title==="string"&&t.title.trim()&&parseDate(t.due)).map(t=>({title:t.title.trim().slice(0,120),due:t.due,done:t.done===true,priority:["low","normal","high"].includes(t.priority)?t.priority:"normal"})),invalid:false};}catch{return {tasks:[],invalid:true};}};
  const init=()=>{
    if(document.documentElement.dataset.phase217Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase217Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase217-trigger";trigger.textContent="Workspace calendar";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open your private workspace calendar");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase217-dialog";dialog.setAttribute("aria-labelledby","wt-phase217-title");
    dialog.innerHTML=`<header><div><p class="wt-phase217-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase217-title">Workspace calendar</h2><p>See Planner due dates in a simple monthly view.</p></div><button type="button" class="wt-phase217-close" aria-label="Close workspace calendar">×</button></header><section><p class="wt-phase217-privacy">Read-only calendar. It reads existing Planner tasks saved in this browser; it does not change, upload or sync them.</p><div class="wt-phase217-month"><button type="button" class="wt-phase217-prev" aria-label="Previous month">←</button><h3 class="wt-phase217-month-label"></h3><button type="button" class="wt-phase217-next" aria-label="Next month">→</button><button type="button" class="wt-phase217-today">Today</button></div><div class="wt-phase217-weekdays" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div><div class="wt-phase217-grid" role="group" aria-label="Calendar days"></div><p class="wt-phase217-summary" aria-live="polite"></p><div class="wt-phase217-day-head"><h3 class="wt-phase217-selected-label"></h3><span class="wt-phase217-count"></span></div><ul class="wt-phase217-tasks" aria-label="Tasks due on selected day"></ul><p class="wt-phase217-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase217-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),grid=$(".wt-phase217-grid"),list=$(".wt-phase217-tasks"),today=new Date();let month=new Date(today.getFullYear(),today.getMonth(),1),selected=dateKey(today),tasks=[],invalid=false;
    const labelDate=s=>{const d=parseDate(s);return d?d.toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"}):s;};
    const render=()=>{
      $(".wt-phase217-month-label").textContent=month.toLocaleDateString(undefined,{month:"long",year:"numeric"});
      grid.replaceChildren();const first=new Date(month.getFullYear(),month.getMonth(),1),start=new Date(first);start.setDate(1-first.getDay());
      const counts=new Map();tasks.forEach(t=>counts.set(t.due,(counts.get(t.due)||0)+1));
      for(let i=0;i<42;i++){const d=new Date(start);d.setDate(start.getDate()+i);const key=dateKey(d),b=document.createElement("button");b.type="button";b.className="wt-phase217-date";b.textContent=String(d.getDate());b.setAttribute("aria-label",labelDate(key)+(counts.has(key)?", "+counts.get(key)+" task(s) due":""));b.setAttribute("aria-pressed",String(key===selected));if(d.getMonth()!==month.getMonth())b.classList.add("is-outside");if(key===dateKey(today))b.classList.add("is-today");if(counts.has(key)){b.classList.add("has-tasks");const dot=document.createElement("span");dot.className="wt-phase217-dot";dot.setAttribute("aria-hidden","true");b.append(dot);}b.addEventListener("click",()=>{selected=key;render();});grid.append(b);}
      const monthTasks=tasks.filter(t=>{const d=parseDate(t.due);return d&&d.getFullYear()===month.getFullYear()&&d.getMonth()===month.getMonth();});
      $(".wt-phase217-summary").textContent=monthTasks.length+" task"+(monthTasks.length===1?"":"s")+" due this month · "+monthTasks.filter(t=>!t.done).length+" open";
      $(".wt-phase217-selected-label").textContent=labelDate(selected);const dayTasks=tasks.filter(t=>t.due===selected);$(".wt-phase217-count").textContent=dayTasks.length+" task"+(dayTasks.length===1?"":"s");list.replaceChildren();
      if(!dayTasks.length){const empty=document.createElement("li");empty.className="wt-phase217-empty";empty.textContent="No Planner tasks due on this day.";list.append(empty);}
      dayTasks.forEach(t=>{const li=document.createElement("li");li.className="wt-phase217-task"+(t.done?" is-done":"");const title=document.createElement("strong");title.textContent=t.title;const meta=document.createElement("small");meta.textContent=(t.done?"Completed":"Open")+" · "+t.priority+" priority";li.append(title,meta);list.append(li);});
      $(".wt-phase217-status").textContent=invalid?"Planner data could not be read. Your existing records were left untouched.":tasks.length?"Calendar refreshed from this device's Planner.":"No dated Planner tasks found yet.";
    };
    const refresh=()=>{const result=read();tasks=result.tasks;invalid=result.invalid;render();};
    $(".wt-phase217-prev").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render();});
    $(".wt-phase217-next").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render();});
    $(".wt-phase217-today").addEventListener("click",()=>{month=new Date(today.getFullYear(),today.getMonth(),1);selected=dateKey(today);render();});
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{refresh();month=new Date(today.getFullYear(),today.getMonth(),1);selected=dateKey(today);dialog.showModal();});$(".wt-phase217-close").addEventListener("click",close);$(".wt-phase217-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if(e.key===KEY&&dialog.open)refresh();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();