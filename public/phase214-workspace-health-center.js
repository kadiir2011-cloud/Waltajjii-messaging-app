/* Phase 214: read-only local workspace health and maintenance center. */
"use strict";
(() => {
  const SOURCES=[
    {name:"Planner",key:"waltajjii-phase205-planner",shape:v=>Array.isArray(v?.tasks),count:v=>v.tasks.length},
    {name:"Reading list",key:"waltajjii-phase206-reading-list",shape:Array.isArray,count:v=>v.length},
    {name:"Notes",key:"waltajjii-phase207-notes",shape:Array.isArray,count:v=>v.length},
    {name:"Goals",key:"waltajjii-phase208-goals",shape:Array.isArray,count:v=>v.length},
    {name:"Pinned destinations",key:"waltajjii-phase200-pinned",shape:Array.isArray,count:v=>v.length},
    {name:"Recent destinations",key:"waltajjii-phase200-recent",shape:Array.isArray,count:v=>v.length},
    {name:"Focus sessions",key:"waltajjii-phase211-focus-sessions",shape:v=>!!v&&typeof v==="object"&&!Array.isArray(v),count:v=>Number.isInteger(v.completed)?v.completed:0},
    {name:"Accessibility preferences",key:"waltajjii-accessibility-v1",shape:v=>!!v&&typeof v==="object"&&!Array.isArray(v),count:()=>1}
  ];
  const inspect=()=>{
    let totalBytes=0,healthy=0,issues=0,records=0;
    const rows=SOURCES.map(source=>{
      let raw=null,value=null,state="Not created",count=0,bytes=0;
      try{raw=localStorage.getItem(source.key);if(raw!==null){bytes=new Blob([raw]).size;totalBytes+=bytes;value=JSON.parse(raw);if(source.shape(value)){state="Healthy";healthy++;count=source.count(value);records+=count;}else{state="Unexpected format";issues++;}}}
      catch{state="Unreadable data";issues++;}
      return {name:source.name,state,count,bytes};
    });
    return {rows,totalBytes,healthy,issues,records,quota:typeof navigator.storage?.estimate==="function"};
  };
  const formatBytes=n=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB";
  const init=()=>{
    if(document.documentElement.dataset.phase214Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase214Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase214-trigger";trigger.textContent="Workspace health";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Review private workspace data health");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase214-dialog";dialog.setAttribute("aria-labelledby","wt-phase214-title");
    dialog.innerHTML=`<header><div><p class="wt-phase214-eyebrow">PRIVATE WORKSPACE · THIS DEVICE</p><h2 id="wt-phase214-title">Workspace health</h2><p>A read-only check of your personal workspace data.</p></div><button type="button" class="wt-phase214-close" aria-label="Close workspace health">×</button></header><section><p class="wt-phase214-privacy">Only storage keys and record counts are inspected. Content is never displayed, changed, uploaded or shared.</p><div class="wt-phase214-summary" aria-live="polite"></div><h3>Workspace areas</h3><ul class="wt-phase214-list"></ul><p class="wt-phase214-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase214-refresh">Run check again</button><button type="button" class="wt-phase214-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s);
    const render=()=>{
      const result=inspect(),summary=$(".wt-phase214-summary"),list=$(".wt-phase214-list");summary.replaceChildren();list.replaceChildren();
      [[String(result.healthy)+"/"+SOURCES.length,"Healthy areas"],[String(result.issues),"Data warnings"],[formatBytes(result.totalBytes),"Local data size"],[String(result.records),"Stored records"]].forEach(([value,label])=>{const card=document.createElement("article"),strong=document.createElement("strong"),span=document.createElement("span");card.className="wt-phase214-card";strong.textContent=value;span.textContent=label;card.append(strong,span);summary.append(card);});
      result.rows.forEach(row=>{const item=document.createElement("li"),name=document.createElement("strong"),state=document.createElement("span"),detail=document.createElement("small");name.textContent=row.name;state.textContent=row.state;detail.textContent=row.state==="Healthy"?(row.count+" record(s) · "+formatBytes(row.bytes)):"No record count available";item.className=row.state==="Healthy"?"wt-phase214-healthy":"wt-phase214-notice";item.append(name,state,detail);list.append(item);});
      $(".wt-phase214-status").textContent=result.issues?"Check complete. "+result.issues+" area(s) need attention; use Backup & restore before making changes.":"Check complete. No malformed workspace data was detected.";
    };
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{render();dialog.showModal();});$(".wt-phase214-refresh").addEventListener("click",render);$(".wt-phase214-close").addEventListener("click",close);$(".wt-phase214-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
