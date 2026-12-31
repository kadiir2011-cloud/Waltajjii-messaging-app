/* Phase 222: read-only command center for private goals, action steps and check-ins. */
"use strict";
(() => {
  const GOALS="waltajjii-phase208-goals",ACTIONS="waltajjii-phase221-goal-actions",CHECKINS="waltajjii-phase219-goal-checkins";
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=(key)=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v.slice(0,100):[];}catch{return[];}};
  const validDate=s=>{if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00");return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(s.slice(0,4))&&d.getMonth()+1===Number(s.slice(5,7))&&d.getDate()===Number(s.slice(8,10));};
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");};
  const collect=()=>{
    const goals=read(GOALS).filter(g=>g&&typeof g.id==="string"&&clean(g.title,100)).map(g=>({id:g.id.slice(0,80),title:clean(g.title,100),detail:clean(g.detail,300),target:Math.max(1,Math.min(999,Number(g.target)||1)),progress:Math.max(0,Math.min(999,Number(g.progress)||0)),cadence:["daily","weekly","one-time"].includes(g.cadence)?g.cadence:"weekly"}));
    const actions=read(ACTIONS).filter(a=>a&&typeof a.goalId==="string"&&clean(a.title,120)).map(a=>({goalId:a.goalId.slice(0,80),title:clean(a.title,120),due:validDate(a.due)?a.due:"",done:a.done===true}));
    const checkins=read(CHECKINS).filter(c=>c&&typeof c.goalId==="string"&&validDate(c.date)&&typeof c.note==="string").map(c=>({goalId:c.goalId.slice(0,80),date:c.date,note:clean(c.note,1000)}));
    const day=today();
    return goals.map(g=>{
      const linked=actions.filter(a=>a.goalId===g.id),notes=checkins.filter(c=>c.goalId===g.id).sort((a,b)=>b.date.localeCompare(a.date));
      const open=linked.filter(a=>!a.done),overdue=open.filter(a=>a.due&&a.due<day);
      return {...g,complete:g.progress>=g.target,percent:Math.min(100,Math.round(g.progress/g.target*100)),open:open.length,overdue:overdue.length,latest:notes[0]||null,checkinCount:notes.length};
    });
  };
  const init=()=>{
    if(document.documentElement.dataset.phase222Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase222Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase222-trigger";trigger.textContent="Goal command center";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private goal command center");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase222-dialog";dialog.setAttribute("aria-labelledby","wt-phase222-title");
    dialog.innerHTML=`<header><div><p class="wt-phase222-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase222-title">Goal command center</h2><p>A single view of your goals, next actions and reflections.</p></div><button type="button" class="wt-phase222-close" aria-label="Close goal command center">×</button></header><section><p class="wt-phase222-privacy">Read-only overview of your existing goals, private action steps and check-ins on this device. It does not edit progress or entries. Nothing is uploaded or synced.</p><div class="wt-phase222-stats" aria-live="polite"><article><span>Goals</span><strong data-stat="goals">0</strong></article><article><span>Open actions</span><strong data-stat="open">0</strong></article><article><span>Overdue actions</span><strong data-stat="overdue">0</strong></article><article><span>Completed goals</span><strong data-stat="complete">0</strong></article></div><label class="wt-phase222-search-label" for="wt-phase222-search">Find a goal</label><input id="wt-phase222-search" type="search" maxlength="100" placeholder="Search goals or descriptions"><div class="wt-phase222-filters" role="group" aria-label="Filter goals"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="active" aria-pressed="false">In progress</button><button type="button" data-filter="done" aria-pressed="false">Completed</button><button type="button" data-filter="attention" aria-pressed="false">Needs attention</button></div><ul class="wt-phase222-list" aria-label="Goal overview"></ul><p class="wt-phase222-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase222-refresh">Refresh overview</button><button type="button" class="wt-phase222-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),list=$(".wt-phase222-list"),search=$("#wt-phase222-search"),status=$(".wt-phase222-status");
    let filter="all";
    const render=()=>{
      const data=collect(),query=search.value.trim().toLocaleLowerCase();
      const visible=data.filter(g=>(filter==="all"||(filter==="active"?!g.complete:filter==="done"?g.complete:g.overdue>0))&&(!query||[g.title,g.detail,g.cadence].join(" ").toLocaleLowerCase().includes(query)));
      const totals={goals:data.length,open:data.reduce((n,g)=>n+g.open,0),overdue:data.reduce((n,g)=>n+g.overdue,0),complete:data.filter(g=>g.complete).length};
      dialog.querySelectorAll("[data-stat]").forEach(el=>el.textContent=String(totals[el.dataset.stat]));
      dialog.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
      list.replaceChildren();
      if(!visible.length){const empty=document.createElement("li");empty.className="wt-phase222-empty";empty.textContent=data.length?"No goals match this view.":"Create a goal in My Goals to see your overview here.";list.append(empty);}
      visible.forEach(g=>{
        const li=document.createElement("li"),head=document.createElement("div"),title=document.createElement("strong"),state=document.createElement("span"),detail=document.createElement("p"),progress=document.createElement("progress"),meta=document.createElement("p"),latest=document.createElement("p");
        li.className="wt-phase222-item";title.textContent=g.title;state.className="wt-phase222-state";state.textContent=g.complete?"Completed":g.overdue?"Needs attention":"In progress";head.className="wt-phase222-item-head";head.append(title,state);
        detail.className="wt-phase222-detail";detail.textContent=g.detail||g.cadence.replace("-"," ")+" goal";
        progress.max=100;progress.value=g.percent;progress.setAttribute("aria-label",g.title+" progress "+g.percent+" percent");
        meta.className="wt-phase222-meta";meta.textContent=g.progress+" / "+g.target+" progress · "+g.open+" open action"+(g.open===1?"":"s")+(g.overdue?" · "+g.overdue+" overdue":"")+" · "+g.checkinCount+" check-in"+(g.checkinCount===1?"":"s");
        latest.className="wt-phase222-latest";latest.textContent=g.latest?"Latest reflection ("+g.latest.date+"): "+g.latest.note:"No check-in reflections yet.";
        li.append(head,detail,progress,meta,latest);list.append(li);
      });
      status.textContent="Overview refreshed from private data stored on this device.";
    };
    dialog.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;render();}));
    search.addEventListener("input",render);$(".wt-phase222-refresh").addEventListener("click",render);
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{search.value="";filter="all";render();dialog.showModal();});$(".wt-phase222-close").addEventListener("click",close);$(".wt-phase222-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if([GOALS,ACTIONS,CHECKINS].includes(e.key)&&dialog.open)render();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  const observer=new MutationObserver(init);observer.observe(document.documentElement,{childList:true,subtree:true});
})();
