/* Phase 219: private goal check-in journal, separate from existing goal records. */
"use strict";
(() => {
  const GOALS="waltajjii-phase208-goals",KEY="waltajjii-phase219-goal-checkins",LIMIT=100;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const readGoals=()=>{try{const v=JSON.parse(localStorage.getItem(GOALS)||"[]");return Array.isArray(v)?v.slice(0,100).filter(g=>g&&typeof g.id==="string"&&clean(g.title,100)).map(g=>({id:g.id,title:clean(g.title,100)})):[];}catch{return[];}};
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.slice(0,LIMIT).filter(x=>x&&typeof x.id==="string"&&typeof x.goalId==="string"&&typeof x.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&typeof x.note==="string").map(x=>({id:x.id.slice(0,80),goalId:x.goalId.slice(0,80),date:x.date,note:clean(x.note,1000)})):[];}catch{return[];}};
  const init=()=>{
    if(document.documentElement.dataset.phase219Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase219Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase219-trigger";trigger.textContent="Goal check-ins";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private goal check-in journal");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase219-dialog";dialog.setAttribute("aria-labelledby","wt-phase219-title");
    dialog.innerHTML=`<header><div><p class="wt-phase219-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase219-title">Goal check-ins</h2><p>Record what you did, learned or want to try next.</p></div><button type="button" class="wt-phase219-close" aria-label="Close goal check-ins">×</button></header><section><p class="wt-phase219-privacy">Check-ins are stored separately in this browser. Existing goals and progress are never edited by this journal. Nothing is uploaded or synced.</p><form class="wt-phase219-form"><label for="wt-phase219-goal">Goal</label><select id="wt-phase219-goal" required><option value="">Choose a goal…</option></select><label for="wt-phase219-date">Check-in date</label><input id="wt-phase219-date" type="date" required><label for="wt-phase219-note">Reflection</label><textarea id="wt-phase219-note" rows="3" maxlength="1000" required placeholder="What progress did you make? What is your next step?"></textarea><button type="submit">Save check-in</button></form><div class="wt-phase219-history-head"><h3>Recent check-ins</h3><label for="wt-phase219-filter">Filter by goal</label><select id="wt-phase219-filter"><option value="">All goals</option></select></div><p class="wt-phase219-summary" aria-live="polite"></p><ul class="wt-phase219-list" aria-label="Goal check-in history"></ul><p class="wt-phase219-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase219-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),form=$(".wt-phase219-form"),goal=$("#wt-phase219-goal"),date=$("#wt-phase219-date"),note=$("#wt-phase219-note"),filter=$("#wt-phase219-filter"),list=$(".wt-phase219-list"),status=$(".wt-phase219-status");
    let goals=[],entries=[];
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(entries));return true;}catch{return false;}};
    const render=()=>{
      const names=new Map(goals.map(g=>[g.id,g.title])),selected=filter.value;
      const visible=entries.filter(e=>!selected||e.goalId===selected).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
      $(".wt-phase219-summary").textContent=visible.length+" check-in"+(visible.length===1?"":"s")+" shown · "+entries.length+" saved";
      list.replaceChildren();
      if(!visible.length){const empty=document.createElement("li");empty.className="wt-phase219-empty";empty.textContent="No check-ins in this view yet.";list.append(empty);}
      visible.forEach(e=>{const item=document.createElement("li"),head=document.createElement("div"),title=document.createElement("strong"),when=document.createElement("time"),body=document.createElement("p"),remove=document.createElement("button");title.textContent=names.get(e.goalId)||"Goal no longer available";when.dateTime=e.date;when.textContent=e.date;body.textContent=e.note;remove.type="button";remove.className="wt-phase219-remove";remove.textContent="Delete";remove.setAttribute("aria-label","Delete check-in for "+title.textContent+" on "+e.date);remove.addEventListener("click",()=>{if(!window.confirm("Delete this check-in?"))return;const previous=entries;entries=entries.filter(x=>x.id!==e.id);if(save()){status.textContent="Check-in deleted.";}else{entries=previous;status.textContent="Could not save the deletion; the entry was kept."; }render();});head.append(title,when);item.append(head,body,remove);list.append(item);});
    };
    const refreshGoals=()=>{
      goals=readGoals();const old=goal.value,oldFilter=filter.value;
      goal.replaceChildren(new Option("Choose a goal…",""));filter.replaceChildren(new Option("All goals",""));
      goals.forEach(g=>{goal.add(new Option(g.title,g.id));filter.add(new Option(g.title,g.id));});
      goal.value=goals.some(g=>g.id===old)?old:"";filter.value=goals.some(g=>g.id===oldFilter)?oldFilter:"";
      form.querySelector("button[type=submit]").disabled=!goals.length;
      status.textContent=goals.length?"":"Add a goal in My Goals before recording a check-in.";
    };
    form.addEventListener("submit",e=>{e.preventDefault();const goalId=goal.value,reflection=clean(note.value,1000),day=date.value;if(!goals.some(g=>g.id===goalId)||!reflection||!/^\d{4}-\d{2}-\d{2}$/.test(day)){status.textContent="Choose a goal, date and reflection.";return;}if(entries.length>=LIMIT){status.textContent="The journal is limited to 100 check-ins. Delete an old entry before adding another.";return;}entries.unshift({id:"checkin-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),goalId,date:day,note:reflection});if(save()){note.value="";status.textContent="Check-in saved privately on this device.";}else{entries.shift();status.textContent="Could not save. Browser storage may be unavailable."; }render();});
    filter.addEventListener("change",render);
    const open=()=>{goals=readGoals();entries=read();refreshGoals();const now=new Date();date.value=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");render();dialog.showModal();};
    trigger.addEventListener("click",open);$(".wt-phase219-close").addEventListener("click",()=>dialog.close());$(".wt-phase219-done").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
    window.addEventListener("storage",e=>{if(e.key===GOALS&&dialog.open){refreshGoals();render();}if(e.key===KEY&&dialog.open){entries=read();render();}});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
