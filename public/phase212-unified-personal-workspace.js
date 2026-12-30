/* Phase 212: unified, read-only search across private browser-local workspaces. */
"use strict";
(() => {
  const SOURCES=[
    {id:"tasks",label:"Planner tasks",key:"waltajjii-phase205-planner",limit:100,items:v=>Array.isArray(v?.tasks)?v.tasks:[],title:x=>x.title,body:x=>[x.notes,x.due,x.priority,x.done?"completed":"open"].join(" "),target:"My Planner"},
    {id:"reading",label:"Reading list",key:"waltajjii-phase206-reading-list",limit:100,items:v=>Array.isArray(v)?v:[],title:x=>x.title,body:x=>[x.category,x.note,x.url,x.read?"read":"to read"].join(" "),target:"My Reading List"},
    {id:"notes",label:"Notes",key:"waltajjii-phase207-notes",limit:200,items:v=>Array.isArray(v)?v:[],title:x=>x.title,body:x=>[x.body,x.category,x.pinned?"pinned":""].join(" "),target:"My Notes"},
    {id:"goals",label:"Goals",key:"waltajjii-phase208-goals",limit:100,items:v=>Array.isArray(v)?v:[],title:x=>x.title,body:x=>[x.detail,x.cadence,Number(x.progress)>=Number(x.target)?"completed":"in progress"].join(" "),target:"My Goals"}
  ];
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}};
  const text=v=>typeof v==="string"?v:"";
  const init=()=>{
    if(document.documentElement.dataset.phase212Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase212Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase212-trigger";trigger.textContent="Workspace search";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Search your personal workspace");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase212-dialog";dialog.setAttribute("aria-labelledby","wt-phase212-title");
    dialog.innerHTML=`<header><div><p class="wt-phase212-eyebrow">PRIVATE · ON THIS DEVICE</p><h2 id="wt-phase212-title">Search your workspace</h2><p>Find tasks, saved resources, notes and goals in one place.</p></div><button type="button" class="wt-phase212-close" aria-label="Close workspace search">×</button></header><section><label for="wt-phase212-query">Search all personal workspaces</label><input id="wt-phase212-query" type="search" maxlength="120" autocomplete="off" placeholder="Search titles, notes, categories or links"><div class="wt-phase212-filters" role="group" aria-label="Filter by workspace"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="tasks" aria-pressed="false">Tasks</button><button type="button" data-filter="reading" aria-pressed="false">Reading</button><button type="button" data-filter="notes" aria-pressed="false">Notes</button><button type="button" data-filter="goals" aria-pressed="false">Goals</button></div><p class="wt-phase212-summary" role="status" aria-live="polite">Enter a word or phrase to search your local workspace.</p><ul class="wt-phase212-results" aria-label="Workspace search results"></ul><p class="wt-phase212-privacy">Search runs locally in this browser. It does not upload, change or share your personal workspace data.</p></section><footer><button type="button" class="wt-phase212-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),query=$("#wt-phase212-query"),list=$(".wt-phase212-results"),summary=$(".wt-phase212-summary");let filter="all";
    const render=()=>{
      const q=query.value.trim().toLocaleLowerCase();list.replaceChildren();
      dialog.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
      if(!q){summary.textContent="Enter a word or phrase to search your local workspace.";return;}
      const results=[];
      for(const source of SOURCES){if(filter!=="all"&&filter!==source.id)continue;const raw=read(source.key);const items=source.items(raw).filter(x=>x&&typeof x==="object").slice(0,source.limit);
        for(const item of items){const title=text(source.title(item)).slice(0,180);if(!title)continue;const detail=text(source.body(item)).slice(0,1200);if((title+" "+detail).toLocaleLowerCase().includes(q))results.push({source,title,detail,item});}
      }
      results.sort((a,b)=>a.title.localeCompare(b.title));summary.textContent=results.length+" matching item"+(results.length===1?"":"s")+" found across your local workspaces.";
      if(!results.length){const empty=document.createElement("li");empty.className="wt-phase212-empty";empty.textContent="No matching items. Try another word or workspace filter.";list.append(empty);return;}
      results.slice(0,100).forEach(result=>{
        const row=document.createElement("li");row.className="wt-phase212-result";
        const copy=document.createElement("div"),heading=document.createElement("strong"),meta=document.createElement("span"),detail=document.createElement("p"),open=document.createElement("button");
        heading.textContent=result.title;meta.className="wt-phase212-meta";meta.textContent=result.source.label;detail.textContent=result.detail.replace(/\\s+/g," ").trim().slice(0,180);
        open.type="button";open.textContent="Open "+result.source.target;open.addEventListener("click",()=>{dialog.close();const button=[...document.querySelectorAll(".wt-dashboard-topbar-actions button")].find(b=>b!==trigger&&b.textContent.trim()===result.source.target);if(button)button.click();else summary.textContent=result.source.target+" is not currently available in the dashboard toolbar.";});
        copy.append(heading,meta,detail);row.append(copy,open);list.append(row);
      });
    };
    trigger.addEventListener("click",()=>{query.value="";filter="all";render();dialog.showModal();query.focus();});
    query.addEventListener("input",render);dialog.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;render();}));
    const close=()=>dialog.close();$(".wt-phase212-close").addEventListener("click",close);$(".wt-phase212-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
