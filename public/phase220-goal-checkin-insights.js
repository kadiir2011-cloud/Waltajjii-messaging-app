/* Phase 220: read-only insights from private Phase 219 goal check-ins. */
"use strict";
(() => {
  const CHECKINS="waltajjii-phase219-goal-checkins",GOALS="waltajjii-phase208-goals";
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||"[]");}catch{return[];}};
  const dateValue=s=>{if(typeof s!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return null;const d=new Date(s+"T00:00:00");return Number.isNaN(d.getTime())||d.getFullYear()!==Number(s.slice(0,4))||d.getMonth()+1!==Number(s.slice(5,7))||d.getDate()!==Number(s.slice(8,10))?null:d;};
  const collect=range=>{
    const goalsRaw=read(GOALS),goals=Array.isArray(goalsRaw)?goalsRaw.slice(0,100).filter(g=>g&&typeof g.id==="string").map(g=>({id:g.id,title:clean(g.title,100)||"Untitled goal"})):[];
    const raw=read(CHECKINS),entries=Array.isArray(raw)?raw.slice(0,100).filter(e=>e&&typeof e.goalId==="string"&&typeof e.note==="string"&&dateValue(e.date)).map(e=>({goalId:e.goalId,date:e.date,note:clean(e.note,1000)})):[];
    const now=new Date();now.setHours(0,0,0,0);const cutoff=new Date(now);if(range!=="all")cutoff.setDate(cutoff.getDate()-(range==="7"?6:29));
    const visible=entries.filter(e=>range==="all"||dateValue(e.date)>=cutoff);
    const days=new Set(visible.map(e=>e.date));
    const byGoal=goals.map(g=>({title:g.title,count:visible.filter(e=>e.goalId===g.id).length,latest:visible.filter(e=>e.goalId===g.id).map(e=>e.date).sort().at(-1)||""})).filter(g=>g.count).sort((a,b)=>b.count-a.count||a.title.localeCompare(b.title));
    const latest=visible.slice().sort((a,b)=>b.date.localeCompare(a.date))[0]||null;
    return {total:visible.length,activeDays:days.size,goalCount:byGoal.length,goals:byGoal,latest,all:entries.length};
  };
  const init=()=>{
    if(document.documentElement.dataset.phase220Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase220Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase220-trigger";trigger.textContent="Goal insights";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private goal check-in insights");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase220-dialog";dialog.setAttribute("aria-labelledby","wt-phase220-title");
    dialog.innerHTML=`<header><div><p class="wt-phase220-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase220-title">Goal check-in insights</h2><p>See the rhythm of your reflections and goal follow-through.</p></div><button type="button" class="wt-phase220-close" aria-label="Close goal insights">×</button></header><section><p class="wt-phase220-privacy">Read-only insights calculated from your private Goal check-ins and current goal list in this browser. No goal progress is changed. Nothing is uploaded or synced.</p><label class="wt-phase220-range-label" for="wt-phase220-range">Time period</label><select id="wt-phase220-range"><option value="7">Last 7 days</option><option value="30" selected>Last 30 days</option><option value="all">All saved check-ins</option></select><div class="wt-phase220-stats" aria-live="polite"><article><span>Check-ins</span><strong data-stat="total">0</strong></article><article><span>Active days</span><strong data-stat="activeDays">0</strong></article><article><span>Goals checked in</span><strong data-stat="goalCount">0</strong></article></div><h3>Activity by goal</h3><ul class="wt-phase220-goals" aria-label="Check-in activity by goal"></ul><div class="wt-phase220-latest"><h3>Most recent reflection</h3><p class="wt-phase220-latest-text">No check-ins in this period.</p></div><p class="wt-phase220-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase220-refresh">Refresh insights</button><button type="button" class="wt-phase220-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),range=$("#wt-phase220-range"),list=$(".wt-phase220-goals");
    const render=()=>{const s=collect(range.value);dialog.querySelectorAll("[data-stat]").forEach(el=>el.textContent=String(s[el.dataset.stat]));list.replaceChildren();if(!s.goals.length){const empty=document.createElement("li");empty.className="wt-phase220-empty";empty.textContent="No goal check-ins found for this period.";list.append(empty);}s.goals.forEach(g=>{const li=document.createElement("li"),top=document.createElement("div"),name=document.createElement("strong"),count=document.createElement("span"),date=document.createElement("small"),bar=document.createElement("div"),fill=document.createElement("span");name.textContent=g.title;count.textContent=g.count+" check-in"+(g.count===1?"":"s");date.textContent="Latest: "+g.latest;bar.className="wt-phase220-bar";bar.setAttribute("role","img");bar.setAttribute("aria-label",g.count+" check-ins for "+g.title);fill.style.width=Math.max(8,Math.round(g.count/Math.max(1,s.goals[0].count)*100))+"%";bar.append(fill);top.append(name,count);li.append(top,date,bar);list.append(li);});$(".wt-phase220-latest-text").textContent=s.latest?s.latest.date+" — "+s.latest.note:"No check-ins in this period.";$(".wt-phase220-status").textContent=s.all+" check-in"+(s.all===1?"":"s")+" saved on this device.";};
    const open=()=>{render();dialog.showModal();};trigger.addEventListener("click",open);range.addEventListener("change",render);$(".wt-phase220-refresh").addEventListener("click",render);const close=()=>dialog.close();$(".wt-phase220-close").addEventListener("click",close);$(".wt-phase220-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});window.addEventListener("storage",e=>{if((e.key===CHECKINS||e.key===GOALS)&&dialog.open)render();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
