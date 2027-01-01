/* Phase 208: private browser-local goals and habit tracker. */
"use strict";
(() => {
  const KEY="waltajjii-phase208-goals",LIMIT=100;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(a)?a.slice(0,LIMIT).filter(x=>x&&typeof x==="object"&&clean(x.id,80)&&clean(x.title,100)).map(x=>({id:clean(x.id,80),title:clean(x.title,100),detail:clean(x.detail,500),target:Math.max(1,Math.min(999,Number(x.target)||1)),progress:Math.max(0,Math.min(999,Number(x.progress)||0)),cadence:["daily","weekly","one-time"].includes(x.cadence)?x.cadence:"weekly",updatedAt:Number(x.updatedAt)||Date.now()})):[];}catch{return[];}};
  let goals=read(),editing=null,filter="all";
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(goals));return true;}catch{return false;}};
  const init=()=>{
    if(document.documentElement.dataset.phase208Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase208Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase208-trigger";trigger.textContent="My Goals";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open your private goals and habits");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase208-dialog";dialog.setAttribute("aria-labelledby","wt-phase208-title");
    dialog.innerHTML=`
      <header class="wt-phase208-head"><div><p class="wt-phase208-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase208-title">My Goals & Habits</h2><p>Set a goal, track your progress and build steady routines.</p></div><button type="button" class="wt-phase208-close" aria-label="Close goals">×</button></header>
      <section class="wt-phase208-content"><p class="wt-phase208-privacy"><strong>Private by design:</strong> goals stay in this browser on this device. They are not synced to your Waltajjii account or sent to Waltajjii servers.</p>
      <form class="wt-phase208-form"><label for="wt-phase208-title-input">Goal or habit</label><input id="wt-phase208-title-input" name="title" required maxlength="100" placeholder="e.g. Read for 20 minutes"><label for="wt-phase208-detail">Why it matters (optional)</label><textarea id="wt-phase208-detail" name="detail" maxlength="500" rows="2" placeholder="Add a short note"></textarea><div class="wt-phase208-fields"><div><label for="wt-phase208-target">Target check-ins</label><input id="wt-phase208-target" name="target" type="number" min="1" max="999" value="7" required></div><div><label for="wt-phase208-cadence">Frequency</label><select id="wt-phase208-cadence" name="cadence"><option value="daily">Daily</option><option value="weekly" selected>Weekly</option><option value="one-time">One-time</option></select></div></div><div class="wt-phase208-form-actions"><button type="submit" class="wt-phase208-save">Save goal</button><button type="button" class="wt-phase208-cancel secondary" hidden>Cancel edit</button></div></form>
      <div class="wt-phase208-list-head"><h3>Your goals</h3><div class="wt-phase208-filters" role="group" aria-label="Filter goals"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="active" aria-pressed="false">In progress</button><button type="button" data-filter="done" aria-pressed="false">Completed</button></div></div>
      <label class="wt-phase208-search-label" for="wt-phase208-search">Search goals</label><input id="wt-phase208-search" class="wt-phase208-search" type="search" maxlength="100" placeholder="Search your goals"><p class="wt-phase208-summary" aria-live="polite"></p><ul class="wt-phase208-list" aria-label="Your goals"></ul><p class="wt-phase208-status" role="status" aria-live="polite"></p></section><footer class="wt-phase208-foot"><button type="button" class="wt-phase208-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),form=$(".wt-phase208-form"),list=$(".wt-phase208-list"),status=$(".wt-phase208-status");
    const announce=m=>{status.textContent=save()?m:"Browser storage is unavailable; changes may not persist after this session.";};
    const reset=()=>{form.reset();editing=null;$(".wt-phase208-save").textContent="Save goal";$(".wt-phase208-cancel").hidden=true;};
    const render=()=>{
      dialog.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
      const q=$(".wt-phase208-search").value.trim().toLocaleLowerCase();
      const visible=goals.filter(g=>(filter==="all"||(filter==="done"?g.progress>=g.target:g.progress<g.target))&&(!q||[g.title,g.detail,g.cadence].join(" ").toLocaleLowerCase().includes(q))).sort((a,b)=>Number(b.progress>=b.target)-Number(a.progress>=a.target)||b.updatedAt-a.updatedAt);
      $(".wt-phase208-summary").textContent=goals.length+" goals · "+goals.filter(g=>g.progress>=g.target).length+" completed";
      list.replaceChildren();
      if(!visible.length){const empty=document.createElement("li");empty.className="wt-phase208-empty";empty.textContent=goals.length?"No goals match this view.":"No goals yet. Add one above to get started.";list.append(empty);}
      visible.forEach(g=>{
        const row=document.createElement("li");row.className="wt-phase208-item"+(g.progress>=g.target?" is-done":"");
        const h=document.createElement("h4");h.textContent=g.title;
        const detail=document.createElement("p");detail.className="wt-phase208-detail";detail.textContent=g.detail||g.cadence.replace("-"," ")+" goal";
        const progress=document.createElement("p");progress.className="wt-phase208-progress";progress.textContent=Math.min(g.progress,g.target)+" of "+g.target+" check-ins · "+g.cadence;
        const bar=document.createElement("progress");bar.max=g.target;bar.value=Math.min(g.progress,g.target);bar.setAttribute("aria-label",g.title+" progress");
        const controls=document.createElement("div");controls.className="wt-phase208-item-actions";
        const make=(label,fn)=>{const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=label;b.addEventListener("click",fn);return b;};
        controls.append(make(g.progress>=g.target?"Completed":"Add check-in",()=>{if(g.progress<g.target){g.progress++;g.updatedAt=Date.now();announce(g.progress>=g.target?"Goal completed!":"Progress updated.");render();}}),make("Edit",()=>{editing=g.id;form.elements.title.value=g.title;form.elements.detail.value=g.detail;form.elements.target.value=g.target;form.elements.cadence.value=g.cadence;$(".wt-phase208-save").textContent="Update goal";$(".wt-phase208-cancel").hidden=false;form.elements.title.focus();}),make("Delete",()=>{if(!window.confirm("Delete this goal?"))return;goals=goals.filter(x=>x.id!==g.id);if(editing===g.id)reset();announce("Goal deleted.");render();}));
        row.append(h,detail,progress,bar,controls);list.append(row);
      });
    };
    form.addEventListener("submit",e=>{e.preventDefault();const title=clean(form.elements.title.value,100),detail=clean(form.elements.detail.value,500),target=Math.max(1,Math.min(999,Number(form.elements.target.value)||1)),cadence=form.elements.cadence.value;if(!title){status.textContent="Enter a goal or habit.";return;}if(editing){const g=goals.find(x=>x.id===editing);if(g)Object.assign(g,{title,detail,target,progress:Math.min(g.progress,target),cadence,updatedAt:Date.now()});announce("Goal updated on this device.");}else{if(goals.length>=LIMIT){status.textContent="The goals workspace is limited to 100 goals. Delete one before adding another.";return;}goals.unshift({id:"goal-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),title,detail,target,progress:0,cadence,updatedAt:Date.now()});announce("Goal saved on this device.");}reset();render();});
    $(".wt-phase208-cancel").addEventListener("click",reset);
    dialog.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;render();}));
    $(".wt-phase208-search").addEventListener("input",render);
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{goals=read();render();status.textContent="";dialog.showModal();});$(".wt-phase208-close").addEventListener("click",close);$(".wt-phase208-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if(e.key===KEY&&!dialog.open){goals=read();}});
    render();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
