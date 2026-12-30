/* Phase 209: user-controlled backup and restore of selected browser-local workspaces. */
"use strict";
(() => {
  const VERSION=1,MAX_BYTES=5*1024*1024;
  const GROUPS=[
    ["planner","Personal planner","waltajjii-phase205-planner"],
    ["readingList","Reading list","waltajjii-phase206-reading-list"],
    ["notes","Private notes","waltajjii-phase207-notes"],
    ["goals","Goals and habits","waltajjii-phase208-goals"],
    ["navigation","Pinned and recent destinations","waltajjii-phase200-pinned"],
    ["recent","Recent destinations","waltajjii-phase200-recent"],
    ["accessibility","Accessibility preferences","waltajjii-accessibility-v1"]
  ];
  const safeRead=key=>{try{const v=localStorage.getItem(key);return v===null?null:JSON.parse(v);}catch{return null;}};
  const init=()=>{
    if(document.documentElement.dataset.phase209Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase209Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase209-trigger";trigger.textContent="Backup & restore";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Back up or restore your private local workspace");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase209-dialog";dialog.setAttribute("aria-labelledby","wt-phase209-title");
    dialog.innerHTML=`<header><div><p class="wt-phase209-eyebrow">YOUR DEVICE · YOUR CONTROL</p><h2 id="wt-phase209-title">Workspace backup & restore</h2><p>Move selected personal workspace data between browsers or devices.</p></div><button type="button" class="wt-phase209-close" aria-label="Close backup and restore">×</button></header><section><p class="wt-phase209-note"><strong>Privacy:</strong> backup files are created and read in this browser. Nothing is uploaded to Waltajjii. Messages, calls, account credentials, uploads and server records are never included.</p><h3>Included categories</h3><div class="wt-phase209-groups"></div><div class="wt-phase209-actions"><button type="button" class="wt-phase209-export">Download backup</button><label class="wt-phase209-import">Choose backup file<input type="file" accept="application/json,.json" hidden></label></div><p class="wt-phase209-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase209-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),status=$(".wt-phase209-status"),list=$(".wt-phase209-groups");
    const render=()=>{list.replaceChildren();GROUPS.forEach(([id,label,key])=>{const row=document.createElement("label");row.className="wt-phase209-row";const input=document.createElement("input");input.type="checkbox";input.value=id;input.checked=true;const name=document.createElement("span");name.textContent=label;row.append(input,name);list.append(row);});};
    const selected=()=>GROUPS.filter(([id])=>[...list.querySelectorAll("input:checked")].some(x=>x.value===id));
    trigger.addEventListener("click",()=>{render();status.textContent="";dialog.showModal();});
    $(".wt-phase209-close").addEventListener("click",()=>dialog.close());$(".wt-phase209-done").addEventListener("click",()=>dialog.close());
    $(".wt-phase209-export").addEventListener("click",()=>{
      const groups=selected();if(!groups.length){status.textContent="Select at least one category.";return;}
      const data={format:"waltajjii-local-workspace-backup",version:VERSION,createdAt:new Date().toISOString(),categories:Object.fromEntries(groups.map(([id,label,key])=>[id,{label,data:safeRead(key)}]).filter(([,v])=>v.data!==null]))};
      try{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="waltajjii-workspace-backup.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent="Backup downloaded. Keep the file somewhere safe.";}catch{status.textContent="The browser could not create the backup file.";}
    });
    $(".wt-phase209-import input").addEventListener("change",async e=>{
      const file=e.target.files?.[0];e.target.value="";if(!file)return;
      if(file.size>MAX_BYTES){status.textContent="This file is larger than the 5 MB backup limit.";return;}
      try{
        const payload=JSON.parse(await file.text());
        if(payload?.format!=="waltajjii-local-workspace-backup"||payload.version!==VERSION||!payload.categories||typeof payload.categories!=="object"||Array.isArray(payload.categories))throw Error("format");
        const allowed=new Map(GROUPS.map(([id,label,key])=>[id,{label,key}]));
        const entries=Object.entries(payload.categories);
        if(!entries.length||entries.length>GROUPS.length||entries.some(([id,v])=>!allowed.has(id)||!v||typeof v!=="object"||!("data" in v)))throw Error("categories");
        const names=entries.map(([id])=>allowed.get(id).label);
        if(!window.confirm("Restore "+names.join(", ")+ "? Existing data in these categories on this browser will be replaced. Continue?"))return;
        for(const [id,v] of entries){const {key}=allowed.get(id);if(v.data===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(v.data));}
        status.textContent="Selected workspace categories restored on this browser. Reopen their tools to refresh the view.";
      }catch(err){status.textContent=err?.name==="QuotaExceededError"?"Not enough browser storage to restore this backup.":"This file is not a valid Waltajjii workspace backup.";}
    });
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
