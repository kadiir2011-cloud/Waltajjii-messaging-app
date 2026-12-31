/* Phase 223: private, read-only focus board for existing goal action steps. */
"use strict";
(() => {
  const GOALS="waltajjii-phase208-goals",ACTIONS="waltajjii-phase221-goal-actions";
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=key=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v.slice(0,100):[];}catch{return[];}};
  const validDate=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00");return !Number.isNaN(d.getTime())&&d.getFullYear()===+s.slice(0,4)&&d.getMonth()+1===+s.slice(5,7)&&d.getDate()===+s.slice(8,10);};
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  const collect=()=>{
    const goals=new Map(read(GOALS).filter(g=>g&&typeof g.id==="string").map(g=>[g.id.slice(0,80),clean(g.title,100)||"Untitled goal"]));
    const day=today();
    return read(ACTIONS).filter(a=>a&&typeof a.goalId==="string"&&clean(a.title,120)).map((a,i)=>{
      const due=validDate(a.due)?a.due:"",done=a.done===true;
      const priority=done?4:!due?3:due<day?0:due===day?1:2;
      return {id:clean(a.id,80)||String(i),goalId:a.goalId.slice(0,80),goal:goals.get(a.goalId.slice(0,80))||"Goal no longer available",title:clean(a.title,120),due,done,priority};
    }).sort((a,b)=>a.priority-b.priority||a.due.localeCompare(b.due)||a.title.localeCompare(b.title));
  };
  const init=()=>{
    if(document.documentElement.dataset.phase223Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase223Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase223-trigger";trigger.textContent="Action focus";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private goal action focus board");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase223-dialog";dialog.setAttribute("aria-labelledby","wt-phase223-title");
    dialog.innerHTML=`<header><div><p class="wt-phase223-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase223-title">Action focus board</h2><p>See the next steps that deserve attention first.</p></div><button type="button" class="wt-phase223-close" aria-label="Close action focus board">×</button></header><section><p class="wt-phase223-privacy">A read-only view of action steps already saved with My Goals. Your entries are not changed, uploaded or synced.</p><div class="wt-phase223-summary" aria-live="polite"><span><strong data-count="open">0</strong> open</span><span><strong data-count="overdue">0</strong> overdue</span><span><strong data-count="today">0</strong> due today</span><span><strong data-count="done">0</strong> completed</span></div><label for="wt-phase223-search">Find an action or goal</label><input id="wt-phase223-search" type="search" maxlength="120" placeholder="Search action steps or goals"><div class="wt-phase223-filters" role="group" aria-label="Filter action steps"><button type="button" data-view="open" aria-pressed="true">Open</button><button type="button" data-view="all" aria-pressed="false">All</button><button type="button" data-view="done" aria-pressed="false">Completed</button></div><ul class="wt-phase223-list" aria-label="Prioritized goal action steps"></ul><p class="wt-phase223-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase223-refresh">Refresh actions</button><button type="button" class="wt-phase223-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),list=$(".wt-phase223-list"),search=$("#wt-phase223-search"),status=$(".wt-phase223-status");
    let view="open";
    const render=()=>{
      const all=collect(),q=search.value.trim().toLocaleLowerCase();
      const open=all.filter(a=>!a.done);
      const visible=all.filter(a=>(view==="all"||(view==="open"?!a.done:a.done))&&(!q||(a.title+" "+a.goal).toLocaleLowerCase().includes(q)));
      const counts={open:open.length,overdue:open.filter(a=>a.priority===0).length,today:open.filter(a=>a.priority===1).length,done:all.filter(a=>a.done).length};
      dialog.querySelectorAll("[data-count]").forEach(el=>el.textContent=String(counts[el.dataset.count]));
      dialog.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.view===view)));
      list.replaceChildren();
      if(!visible.length){const li=document.createElement("li");li.className="wt-phase223-empty";li.textContent=all.length?"No action steps match this view.":"Add action steps in My Goals to see your next steps here.";list.append(li);}
      visible.forEach(a=>{
        const li=document.createElement("li"),top=document.createElement("div"),title=document.createElement("strong"),tag=document.createElement("span"),goal=document.createElement("p"),due=document.createElement("p");
        li.className="wt-phase223-item";top.className="wt-phase223-item-head";title.textContent=a.title;tag.className="wt-phase223-tag";tag.textContent=a.done?"Completed":a.priority===0?"Overdue":a.priority===1?"Due today":a.priority===2?"Upcoming":"No due date";tag.dataset.priority=String(a.priority);
        top.append(title,tag);goal.className="wt-phase223-goal";goal.textContent=a.goal;due.className="wt-phase223-due";due.textContent=a.done?"Completed action":a.due?"Target date: "+a.due:"No target date set";li.append(top,goal,due);list.append(li);
      });
      status.textContent="Showing "+visible.length+" action step"+(visible.length===1?"":"s")+". Sorted by urgency; no data was changed.";
    };
    dialog.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{view=b.dataset.view;render();}));
    search.addEventListener("input",render);$(".wt-phase223-refresh").addEventListener("click",render);
    const close=()=>dialog.close();
    trigger.addEventListener("click",()=>{view="open";search.value="";render();dialog.showModal();});
    $(".wt-phase223-close").addEventListener("click",close);$(".wt-phase223-done").addEventListener("click",close);
    dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if([GOALS,ACTIONS].includes(e.key)&&dialog.open)render();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();
