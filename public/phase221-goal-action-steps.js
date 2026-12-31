/* Phase 221: private action steps linked to existing goals, stored separately. */
"use strict";
(() => {
  const GOALS_KEY="waltajjii-phase208-goals",KEY="waltajjii-phase221-goal-actions",LIMIT=100;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const validDate=s=>{if(typeof s!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00");return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(s.slice(0,4))&&d.getMonth()+1===Number(s.slice(5,7))&&d.getDate()===Number(s.slice(8,10));};
  const readGoals=()=>{try{const v=JSON.parse(localStorage.getItem(GOALS_KEY)||"[]");return Array.isArray(v)?v.slice(0,100).filter(g=>g&&typeof g.id==="string"&&clean(g.title,100)).map(g=>({id:g.id.slice(0,80),title:clean(g.title,100)})):[];}catch{return[];}};
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.slice(0,LIMIT).filter(x=>x&&typeof x.id==="string"&&typeof x.goalId==="string"&&clean(x.title,120)).map(x=>({id:x.id.slice(0,80),goalId:x.goalId.slice(0,80),title:clean(x.title,120),due:validDate(x.due)?x.due:"",done:x.done===true,createdAt:Number.isFinite(Number(x.createdAt))?Number(x.createdAt):0})):[];}catch{return[];}};
  const init=()=>{
    if(document.documentElement.dataset.phase221Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase221Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase221-trigger";trigger.textContent="Goal action steps";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private goal action steps");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase221-dialog";dialog.setAttribute("aria-labelledby","wt-phase221-title");
    dialog.innerHTML=`<header><div><p class="wt-phase221-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase221-title">Goal action steps</h2><p>Turn a goal into small, manageable next actions.</p></div><button type="button" class="wt-phase221-close" aria-label="Close goal action steps">×</button></header><section><p class="wt-phase221-privacy">Action steps are stored separately in this browser. Your existing goals, progress and check-in reflections are not changed. Nothing is uploaded or synced.</p><form class="wt-phase221-form"><label for="wt-phase221-goal">Goal</label><select id="wt-phase221-goal" required><option value="">Choose a goal…</option></select><label for="wt-phase221-title-input">Action step</label><input id="wt-phase221-title-input" maxlength="120" required placeholder="e.g. Read the first chapter"><label for="wt-phase221-due">Target date (optional)</label><input id="wt-phase221-due" type="date"><button type="submit">Add action step</button></form><div class="wt-phase221-list-head"><h3>My action steps</h3><div role="group" aria-label="Filter action steps"><button type="button" data-filter="open" aria-pressed="true">Open</button><button type="button" data-filter="all" aria-pressed="false">All</button><button type="button" data-filter="done" aria-pressed="false">Done</button></div></div><p class="wt-phase221-summary" aria-live="polite"></p><ul class="wt-phase221-list" aria-label="Goal action steps"></ul><p class="wt-phase221-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase221-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),form=$(".wt-phase221-form"),goal=$("#wt-phase221-goal"),title=$("#wt-phase221-title-input"),due=$("#wt-phase221-due"),list=$(".wt-phase221-list"),status=$(".wt-phase221-status");
    let goals=[],items=[],filter="open";
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(items));return true;}catch{return false;}};
    const refreshGoals=()=>{const old=goal.value;goals=readGoals();goal.replaceChildren(new Option("Choose a goal…",""));goals.forEach(g=>goal.add(new Option(g.title,g.id)));goal.value=goals.some(g=>g.id===old)?old:"";form.querySelector("button[type=submit]").disabled=!goals.length;};
    const render=()=>{
      const names=new Map(goals.map(g=>[g.id,g.title])),visible=items.filter(x=>filter==="all"||(filter==="done"?x.done:!x.done)).slice().sort((a,b)=>Number(a.done)-Number(b.done)||(a.due||"9999").localeCompare(b.due||"9999")||b.createdAt-a.createdAt);
      $(".wt-phase221-summary").textContent=items.filter(x=>!x.done).length+" open · "+items.filter(x=>x.done).length+" completed · "+items.length+" total";
      dialog.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
      list.replaceChildren();
      if(!visible.length){const empty=document.createElement("li");empty.className="wt-phase221-empty";empty.textContent=items.length?"No action steps in this view.":"Add a small next action for one of your goals.";list.append(empty);}
      visible.forEach(item=>{
        const row=document.createElement("li"),label=document.createElement("label"),check=document.createElement("input"),body=document.createElement("span"),name=document.createElement("strong"),meta=document.createElement("small"),remove=document.createElement("button");
        check.type="checkbox";check.checked=item.done;check.setAttribute("aria-label",(item.done?"Reopen ":"Complete ")+item.title);
        check.addEventListener("change",()=>{const old=item.done;item.done=check.checked;if(save())status.textContent=item.done?"Action step completed.":"Action step reopened.";else{item.done=old;check.checked=old;status.textContent="Could not save; the action step was kept unchanged.";}render();});
        name.textContent=item.title;meta.textContent=(names.get(item.goalId)||"Goal no longer available")+(item.due?" · Target "+item.due:"");body.append(name,meta);label.append(check,body);
        remove.type="button";remove.className="wt-phase221-remove";remove.textContent="Remove";remove.setAttribute("aria-label","Remove action step "+item.title);
        remove.addEventListener("click",()=>{const previous=items;items=items.filter(x=>x.id!==item.id);if(save())status.textContent="Action step removed.";else{items=previous;status.textContent="Could not save; the action step was kept.";}render();});
        row.append(label,remove);list.append(row);
      });
    };
    form.addEventListener("submit",e=>{e.preventDefault();const goalId=goal.value,text=clean(title.value,120),target=due.value;if(!goals.some(g=>g.id===goalId)||!text||(target&&!validDate(target))){status.textContent="Choose a goal and enter a valid action step and date.";return;}if(items.length>=LIMIT){status.textContent="The list is limited to 100 action steps. Remove one before adding another.";return;}const item={id:"action-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),goalId,title:text,due:target,done:false,createdAt:Date.now()};items.unshift(item);if(save()){form.reset();status.textContent="Action step saved privately on this device.";render();title.focus();}else{items.shift();status.textContent="Could not save. Browser storage may be unavailable."; }});
    dialog.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;render();}));
    const open=()=>{goals=readGoals();items=read();refreshGoals();render();status.textContent=goals.length?"":"Add a goal in My Goals before creating an action step.";dialog.showModal();};
    trigger.addEventListener("click",open);$(".wt-phase221-close").addEventListener("click",()=>dialog.close());$(".wt-phase221-done").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
    window.addEventListener("storage",e=>{if(e.key===GOALS&&dialog.open){refreshGoals();render();}if(e.key===KEY&&dialog.open){items=read();render();}});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
