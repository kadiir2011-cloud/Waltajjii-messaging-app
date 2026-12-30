/* Phase 204: privacy-first controls for browser-local preferences only. */
"use strict";
(() => {
  const GROUPS = [
    {id:"navigation",label:"Navigation and workspace",keys:["waltajjii-phase199-ux","waltajjii-phase199-recents","waltajjii-phase200-pinned","waltajjii-phase200-recent","waltajjii-phase200-focus"],detail:"Search shortcuts, pinned destinations, recent destinations and focus mode."},
    {id:"accessibility",label:"Accessibility display",keys:["waltajjii-accessibility-v1"],detail:"Text size, contrast and reduced-motion preferences."},
    {id:"notifications",label:"Notification preferences",keys:[],detail:"Alert choices, quiet hours, muted conversations and group-specific alert modes."},
    {id:"help",label:"Help preferences",keys:["waltajjii-phase201-help-dismissed"],detail:"The local guided-help preference."},
    {id:"planner",label:"Personal planner",keys:["waltajjii-phase205-planner"],detail:"Tasks and notes saved only in this browser."},
    {id:"reading-list",label:"Personal reading list",keys:["waltajjii-phase206-reading-list"],detail:"Saved links, reading status and notes stored only in this browser."},
    {id:"notes",label:"Private notes",keys:["waltajjii-phase207-notes"],detail:"Personal notes, categories and pinned items saved only in this browser."},
    {id:"goals",label:"Personal goals and habits",keys:["waltajjii-phase208-goals"],detail:"Goal targets, check-ins and progress saved only in this browser."}
  ];
  const accountKey = () => "waltajjii-smart-notifications:" + String(window.WaltajjiiNotificationContext?.currentUsername || "device").trim().toLowerCase();
  const storageKeys = group => group.id === "notifications" ? [accountKey()] : group.keys;
  const read = key => { try { const value=localStorage.getItem(key); if(value===null)return null; try{return JSON.parse(value);}catch{return value;} } catch { return null; } };
  const init = () => {
    if(document.documentElement.dataset.phase204Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");
    if(!actions)return;
    document.documentElement.dataset.phase204Ready="true";
    const trigger=document.createElement("button");
    trigger.type="button";trigger.className="wt-phase204-trigger";trigger.textContent="Privacy & data";
    trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open local privacy and data controls");
    actions.append(trigger);
    const dialog=document.createElement("dialog");
    dialog.className="wt-phase204-dialog";dialog.setAttribute("aria-labelledby","wt-phase204-title");
    dialog.innerHTML=`
      <header class="wt-phase204-head"><div><p class="wt-phase204-eyebrow">YOUR WALTAJJII SETTINGS</p><h2 id="wt-phase204-title">Privacy & local data</h2><p>Review preferences saved by this browser and remove them by category.</p></div><button type="button" class="wt-phase204-close" aria-label="Close privacy controls">×</button></header>
      <section class="wt-phase204-content">
        <p class="wt-phase204-note"><strong>Privacy boundary:</strong> these controls affect only the listed browser preferences. They do not delete messages, account records, uploads, server data or sign-in sessions.</p>
        <div class="wt-phase204-groups" aria-label="Local preference categories"></div>
        <div class="wt-phase204-actions"><button type="button" class="wt-phase204-export">Export preferences</button><button type="button" class="wt-phase204-reset-all secondary">Clear all listed preferences</button></div>
        <p class="wt-phase204-status" role="status" aria-live="polite"></p>
      </section>
      <footer class="wt-phase204-foot"><button type="button" class="wt-phase204-done">Done</button></footer>`;
    document.body.append(dialog);
    const list=dialog.querySelector(".wt-phase204-groups"),status=dialog.querySelector(".wt-phase204-status");
    const close=()=>dialog.close();
    const snapshot=()=>Object.fromEntries(GROUPS.map(group=>[group.id,Object.fromEntries(storageKeys(group).map(key=>[key,read(key)]).filter(([,value])=>value!==null))]));
    const render=()=>{
      list.replaceChildren();
      GROUPS.forEach(group=>{
        const keys=storageKeys(group),count=keys.filter(key=>{try{return localStorage.getItem(key)!==null;}catch{return false;}}).length;
        const row=document.createElement("article");row.className="wt-phase204-group";
        const copy=document.createElement("div"),heading=document.createElement("h3"),detail=document.createElement("p"),meta=document.createElement("small");
        heading.textContent=group.label;detail.textContent=group.detail;meta.textContent=count?count+" saved item"+(count===1?"":"s"):"No saved preferences";
        copy.append(heading,detail,meta);
        const clear=document.createElement("button");clear.type="button";clear.className="secondary";clear.textContent="Clear";clear.disabled=count===0;clear.setAttribute("aria-label","Clear "+group.label.toLowerCase());
        clear.addEventListener("click",()=>{if(!window.confirm("Clear "+group.label.toLowerCase()+" saved on this browser?"))return;keys.forEach(key=>{try{localStorage.removeItem(key);}catch{}});render();status.textContent=group.label+" preferences cleared on this browser.";});
        row.append(copy,clear);list.append(row);
      });
    };
    trigger.addEventListener("click",()=>{render();status.textContent="";dialog.showModal();});
    dialog.querySelector(".wt-phase204-close").addEventListener("click",close);
    dialog.querySelector(".wt-phase204-done").addEventListener("click",close);
    dialog.addEventListener("click",event=>{if(event.target===dialog)close();});
    dialog.querySelector(".wt-phase204-reset-all").addEventListener("click",()=>{
      if(!window.confirm("Clear all listed Waltajjii browser preferences? Your messages and sign-in session will not be deleted."))return;
      GROUPS.flatMap(storageKeys).forEach(key=>{try{localStorage.removeItem(key);}catch{}});
      render();status.textContent="All listed browser preferences were cleared. Sign-in and server data were not changed.";
    });
    dialog.querySelector(".wt-phase204-export").addEventListener("click",()=>{
      try{
        const payload={format:"waltajjii-local-preferences",version:1,exportedAt:new Date().toISOString(),notice:"Browser-local preferences only; no messages, files, credentials or server records.",preferences:snapshot()};
        const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
        const url=URL.createObjectURL(blob),anchor=document.createElement("a");
        anchor.href=url;anchor.download="waltajjii-local-preferences.json";document.body.append(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
        status.textContent="Your browser preference export was prepared.";
      }catch{status.textContent="The browser could not prepare the preference export.";}
    });
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
