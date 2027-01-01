/* Phase 227: private read-only routine calendar and weekly insights. */
"use strict";
(() => {
  const KEY="waltajjii-phase226-routines",READY="phase227Ready";
  const dateKey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const parseDate=s=>{if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return null;const [y,m,d]=s.split("-").map(Number),v=new Date(y,m-1,d);return v.getFullYear()===y&&v.getMonth()===m-1&&v.getDate()===d?v:null;};
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.filter(x=>x&&typeof x==="object"&&typeof x.id==="string"&&Array.isArray(x.completed)):[];}catch{return[];}};
  const init=()=>{
    if(document.documentElement.dataset[READY]==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset[READY]="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase227-trigger";trigger.textContent="Routine insights";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open routine calendar and weekly insights");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase227-dialog";dialog.setAttribute("aria-labelledby","wt-phase227-title");
    dialog.innerHTML=`<header><div><p class="wt-phase227-eyebrow">PRIVATE WORKSPACE · READ ONLY</p><h2 id="wt-phase227-title">Routine calendar</h2><p>Review your check-ins and weekly consistency.</p></div><button type="button" class="wt-phase227-close" aria-label="Close routine insights">×</button></header><section><p class="wt-phase227-privacy">Insights are calculated on this device from your Daily routines. Nothing is uploaded or changed.</p><div class="wt-phase227-week" aria-live="polite"></div><div class="wt-phase227-month-head"><button type="button" class="wt-phase227-prev" aria-label="Previous month">‹</button><h3 class="wt-phase227-month"></h3><button type="button" class="wt-phase227-next" aria-label="Next month">›</button></div><div class="wt-phase227-calendar" role="grid" aria-label="Routine check-in calendar"></div><p class="wt-phase227-day-detail" aria-live="polite"></p><p class="wt-phase227-empty" hidden>No routines found yet. Add routines in Daily routines to see your progress here.</p><p class="wt-phase227-status" role="status" aria-live="polite"></p></section><footer><span class="wt-phase227-total"></span><button type="button" class="wt-phase227-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);let month=new Date();month=new Date(month.getFullYear(),month.getMonth(),1);
    const items=()=>read(),datesFor=day=>items().reduce((n,x)=>n+(x.completed.includes(dateKey(day))?1:0),0);
    const render=()=>{
      const all=items(),now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate()-6),days=Array.from({length:7},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i));
      const total=days.reduce((n,d)=>n+datesFor(d),0),possible=all.length*7,pct=possible?Math.round(total/possible*100):0;
      $(".wt-phase227-week").textContent=all.length?total+" check-ins in the last 7 days · "+pct+"% of possible routine check-ins":"Add routines to begin tracking weekly consistency.";
      $(".wt-phase227-total").textContent=all.length+" routines · read-only";
      $(".wt-phase227-empty").hidden=all.length>0;
      $(".wt-phase227-month").textContent=month.toLocaleDateString(undefined,{month:"long",year:"numeric"});
      const grid=$(".wt-phase227-calendar");grid.replaceChildren();
      ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].forEach(label=>{const el=document.createElement("span");el.className="wt-phase227-weekday";el.textContent=label;el.setAttribute("role","columnheader");grid.append(el);});
      const first=new Date(month.getFullYear(),month.getMonth(),1),offset=first.getDay(),count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
      for(let i=0;i<offset;i++){const blank=document.createElement("span");blank.className="wt-phase227-blank";blank.setAttribute("aria-hidden","true");grid.append(blank);}
      for(let day=1;day<=count;day++){const d=new Date(month.getFullYear(),month.getMonth(),day),n=datesFor(d),cell=document.createElement("button");cell.type="button";cell.className="wt-phase227-date"+(n?" is-active":"");cell.textContent=String(day);cell.setAttribute("role","gridcell");cell.setAttribute("aria-label",d.toLocaleDateString(undefined,{dateStyle:"full"})+": "+n+" routine check-ins");if(dateKey(d)===dateKey(now))cell.classList.add("is-today");cell.addEventListener("click",()=>{$(".wt-phase227-day-detail").textContent=d.toLocaleDateString(undefined,{dateStyle:"full"})+": "+n+" of "+all.length+" routines checked in.";});grid.append(cell);}
      $(".wt-phase227-day-detail").textContent="Select a date to see its check-in count.";
    };
    trigger.addEventListener("click",()=>{month=new Date(new Date().getFullYear(),new Date().getMonth(),1);render();dialog.showModal();});
    $(".wt-phase227-prev").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render();});
    $(".wt-phase227-next").addEventListener("click",()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render();});
    $(".wt-phase227-close").addEventListener("click",()=>dialog.close());$(".wt-phase227-done").addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();