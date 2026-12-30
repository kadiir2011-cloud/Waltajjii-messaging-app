/* Phase 207: private browser-local notes workspace. */
"use strict";
(() => {
  const KEY="waltajjii-phase207-notes", LIMIT=200;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(a)?a.slice(0,LIMIT).filter(x=>x&&typeof x==="object"&&clean(x.id,80)&&clean(x.title,120)).map(x=>({id:clean(x.id,80),title:clean(x.title,120),body:clean(x.body,5000),category:clean(x.category,40),pinned:x.pinned===true,updatedAt:Number(x.updatedAt)||Date.now()})):[];}catch{return[];}};
  let notes=read(),editing=null,filter="all";
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(notes));return true;}catch{return false;}};
  const init=()=>{
    if(document.documentElement.dataset.phase207Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase207Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase207-trigger";trigger.textContent="My Notes";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open your private notes");
    actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase207-dialog";dialog.setAttribute("aria-labelledby","wt-phase207-title");
    dialog.innerHTML=`
      <header class="wt-phase207-head"><div><p class="wt-phase207-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase207-title">My Notes</h2><p>Capture ideas, reminders and useful information.</p></div><button type="button" class="wt-phase207-close" aria-label="Close notes">×</button></header>
      <section class="wt-phase207-content"><p class="wt-phase207-privacy"><strong>Private by design:</strong> notes stay in this browser on this device. They are not synced to your Waltajjii account or sent to Waltajjii servers.</p>
      <form class="wt-phase207-form"><label for="wt-phase207-note-title">Title</label><input id="wt-phase207-note-title" name="title" required maxlength="120" placeholder="Give your note a title"><label for="wt-phase207-note-body">Note</label><textarea id="wt-phase207-note-body" name="body" maxlength="5000" rows="4" placeholder="Write your note..."></textarea><label for="wt-phase207-note-category">Category</label><input id="wt-phase207-note-category" name="category" maxlength="40" placeholder="Personal, work, ideas..."><div class="wt-phase207-form-actions"><button type="submit" class="wt-phase207-save">Save note</button><button type="button" class="wt-phase207-cancel secondary" hidden>Cancel edit</button></div></form>
      <div class="wt-phase207-list-head"><h3>Saved notes</h3><div class="wt-phase207-filters" role="group" aria-label="Filter notes"><button type="button" data-filter="all" aria-pressed="true">All</button><button type="button" data-filter="pinned" aria-pressed="false">Pinned</button></div></div>
      <label class="wt-phase207-search-label" for="wt-phase207-search">Search notes</label><input id="wt-phase207-search" class="wt-phase207-search" type="search" maxlength="100" placeholder="Search titles, notes or categories"><p class="wt-phase207-summary" aria-live="polite"></p><ul class="wt-phase207-list" aria-label="Saved notes"></ul>
      <div class="wt-phase207-actions"><button type="button" class="wt-phase207-export secondary">Export notes</button><button type="button" class="wt-phase207-clear secondary">Clear notes</button></div><p class="wt-phase207-status" role="status" aria-live="polite"></p></section><footer class="wt-phase207-foot"><button type="button" class="wt-phase207-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),form=$(".wt-phase207-form"),list=$(".wt-phase207-list"),status=$(".wt-phase207-status");
    const announce=m=>{status.textContent=persist()?m:"Browser storage is unavailable; changes may not persist after this session.";};
    const resetForm=()=>{form.reset();editing=null;$(".wt-phase207-save").textContent="Save note";$(".wt-phase207-cancel").hidden=true;};
    const render=()=>{
      dialog.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===filter)));
      const q=$(".wt-phase207-search").value.trim().toLocaleLowerCase();
      const visible=notes.filter(n=>(filter==="all"||n.pinned)&&(!q||[n.title,n.body,n.category].join(" ").toLocaleLowerCase().includes(q))).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt);
      $(".wt-phase207-summary").textContent=notes.length+" saved · "+notes.filter(n=>n.pinned).length+" pinned";
      list.replaceChildren();
      if(!visible.length){const empty=document.createElement("li");empty.className="wt-phase207-empty";empty.textContent=notes.length?"No notes match this view.":"No notes yet. Create your first note above.";list.append(empty);}
      visible.forEach(n=>{
        const row=document.createElement("li");row.className="wt-phase207-item"+(n.pinned?" is-pinned":"");
        const h=document.createElement("h4");h.textContent=n.title;
        const meta=document.createElement("p");meta.className="wt-phase207-meta";meta.textContent=[n.category,n.pinned?"Pinned":"",new Date(n.updatedAt).toLocaleString()].filter(Boolean).join(" · ");
        const body=document.createElement("p");body.className="wt-phase207-body";body.textContent=n.body||"";
        const controls=document.createElement("div");controls.className="wt-phase207-item-actions";
        const make=(label,fn)=>{const b=document.createElement("button");b.type="button";b.className="secondary";b.textContent=label;b.addEventListener("click",fn);return b;};
        controls.append(make(n.pinned?"Unpin":"Pin",()=>{n.pinned=!n.pinned;n.updatedAt=Date.now();announce(n.pinned?"Note pinned.":"Note unpinned.");render();}),make("Edit",()=>{editing=n.id;form.elements.title.value=n.title;form.elements.body.value=n.body;form.elements.category.value=n.category;$(".wt-phase207-save").textContent="Update note";$(".wt-phase207-cancel").hidden=false;form.elements.title.focus();}),make("Delete",()=>{if(!window.confirm("Delete this note?"))return;notes=notes.filter(x=>x.id!==n.id);if(editing===n.id)resetForm();announce("Note deleted.");render();}));
        row.append(h,meta,body,controls);list.append(row);
      });
    };
    form.addEventListener("submit",e=>{e.preventDefault();const title=clean(form.elements.title.value,120),body=clean(form.elements.body.value,5000),category=clean(form.elements.category.value,40);if(!title){status.textContent="Enter a title for your note.";return;}if(editing){const n=notes.find(x=>x.id===editing);if(n)Object.assign(n,{title,body,category,updatedAt:Date.now()});announce("Note updated on this device.");}else{if(notes.length>=LIMIT){status.textContent="The notes workspace is limited to 200 notes. Delete a note before adding another.";return;}notes.unshift({id:"note-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),title,body,category,pinned:false,updatedAt:Date.now()});announce("Note saved on this device.");}resetForm();render();});
    $(".wt-phase207-cancel").addEventListener("click",resetForm);
    dialog.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;render();}));
    $(".wt-phase207-search").addEventListener("input",render);
    $(".wt-phase207-clear").addEventListener("click",()=>{if(!notes.length||!window.confirm("Clear all notes saved in this browser?"))return;notes=[];resetForm();announce("All notes cleared on this device.");render();});
    $(".wt-phase207-export").addEventListener("click",()=>{try{const payload={format:"waltajjii-private-notes",version:1,exportedAt:new Date().toISOString(),notice:"Browser-local notes only; no account or server data.",notes};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="waltajjii-private-notes.json";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);status.textContent="Notes export prepared.";}catch{status.textContent="The browser could not prepare the notes export."; }});
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{notes=read();render();status.textContent="";dialog.showModal();});$(".wt-phase207-close").addEventListener("click",close);$(".wt-phase207-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});
    window.addEventListener("storage",e=>{if(e.key===KEY&&!dialog.open){notes=read();}});
    render();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
