/* Phase 226: private daily routine tracker, stored only in this browser. */
"use strict";
(() => {
  const KEY="waltajjii-phase226-routines", LIMIT=50, HISTORY=400;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const localDate=(date=new Date())=>{const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");return y+"-"+m+"-"+d;};
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.slice(0,LIMIT).filter(x=>x&&typeof x==="object"&&typeof x.id==="string"):[];}catch{return[];}};
  const persist=items=>{try{localStorage.setItem(KEY,JSON.stringify(items.slice(0,LIMIT)));return true;}catch{return false;}};
  const makeId=()=>"r-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
  const streak=dates=>{const set=new Set(Array.isArray(dates)?dates:[]);let count=0,d=new Date();while(set.has(localDate(d))){count++;d.setDate(d.getDate()-1);}return count;};
  const init=()=>{
    if(document.documentElement.dataset.phase226Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase226Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase226-trigger";trigger.textContent="Daily routines";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private daily routine tracker");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase226-dialog";dialog.setAttribute("aria-labelledby","wt-phase226-title");
    dialog.innerHTML=`<header><div><p class="wt-phase226-eyebrow">PRIVATE WORKSPACE</p><h2 id="wt-phase226-title">Daily routines</h2><p>Build consistency with small habits you can complete today.</p></div><button type="button" class="wt-phase226-close" aria-label="Close daily routines">×</button></header>
      <section><p class="wt-phase226-privacy">Your routines and check-ins stay in this browser on this device. They are not uploaded or synced.</p>
      <div class="wt-phase226-summary" aria-live="polite"></div>
      <div class="wt-phase226-tools"><label for="wt-phase226-search">Find a routine</label><input id="wt-phase226-search" type="search" maxlength="80" placeholder="Search your routines"><select id="wt-phase226-filter" aria-label="Filter routines"><option value="all">All routines</option><option value="open">Not done today</option><option value="done">Done today</option></select></div>
      <button type="button" class="wt-phase226-add">＋ Add a routine</button><ul class="wt-phase226-list" aria-label="Daily routines"></ul><p class="wt-phase226-status" role="status" aria-live="polite"></p></section>
      <footer><span class="wt-phase226-count"></span><button type="button" class="wt-phase226-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),list=$(".wt-phase226-list"),status=$(".wt-phase226-status"),search=$("#wt-phase226-search"),filter=$("#wt-phase226-filter"),today=localDate();
    const editor=document.createElement("dialog");editor.className="wt-phase226-editor";editor.setAttribute("aria-labelledby","wt-phase226-editor-title");
    editor.innerHTML=`<form method="dialog" class="wt-phase226-form"><h3 id="wt-phase226-editor-title">Add a routine</h3><label>Routine name <input name="name" maxlength="80" required placeholder="e.g. Read for 15 minutes"></label><label>Why it matters (optional) <textarea name="note" maxlength="240" rows="2" placeholder="A short reminder of your reason"></textarea></label><p class="wt-phase226-editor-status" role="status" aria-live="polite"></p><div class="wt-phase226-editor-actions"><button type="button" class="wt-phase226-cancel">Cancel</button><button type="submit">Save routine</button></div></form>`;
    document.body.append(editor);
    let editing=null;
    const render=()=>{
      const items=read(),q=search.value.trim().toLocaleLowerCase(),mode=filter.value;
      const done=items.filter(x=>Array.isArray(x.completed)&&x.completed.includes(today)).length;
      $(".wt-phase226-summary").textContent=done+" of "+items.length+" routines completed today";
      const visible=items.filter(x=>(mode==="all"||(mode==="done"&&(x.completed||[]).includes(today))||(mode==="open"&&!(x.completed||[]).includes(today)))&&(!q||(clean(x.name,80)+" "+clean(x.note,240)).toLocaleLowerCase().includes(q)));
      list.replaceChildren();
      if(!visible.length){const li=document.createElement("li");li.className="wt-phase226-empty";li.textContent=items.length?"No routines match this view.":"Start with one small routine you would like to repeat.";list.append(li);}
      visible.forEach(x=>{
        const li=document.createElement("li"),head=document.createElement("div"),name=document.createElement("strong"),tag=document.createElement("span"),note=document.createElement("p"),meta=document.createElement("p"),controls=document.createElement("div"),toggle=document.createElement("button"),edit=document.createElement("button"),remove=document.createElement("button"),isDone=(x.completed||[]).includes(today);
        li.className="wt-phase226-item";head.className="wt-phase226-item-head";name.textContent=x.name;tag.className="wt-phase226-tag";tag.textContent=isDone?"Completed today":"Open today";head.append(name,tag);
        note.className="wt-phase226-note";note.textContent=clean(x.note,240);meta.className="wt-phase226-meta";meta.textContent=streak(x.completed||[])+"-day current streak · "+(x.completed||[]).length+" total check-ins";
        controls.className="wt-phase226-actions";toggle.type=edit.type=remove.type="button";toggle.textContent=isDone?"Undo today":"Complete today";edit.textContent="Edit";remove.textContent="Delete";
        toggle.addEventListener("click",()=>{const all=read(),at=all.findIndex(y=>y.id===x.id);if(at<0)return;const dates=new Set(Array.isArray(all[at].completed)?all[at].completed:[]);if(dates.has(today))dates.delete(today);else dates.add(today);all[at].completed=Array.from(dates).sort().slice(-HISTORY);if(persist(all)){render();status.textContent=dates.has(today)?"Routine completed for today.":"Today's check-in removed."; }else status.textContent="Could not save. Check browser storage availability.";});
        edit.addEventListener("click",()=>openEditor(x));remove.addEventListener("click",()=>{if(!window.confirm("Delete this routine and its check-in history?"))return;const all=read().filter(y=>y.id!==x.id);persist(all);render();status.textContent="Routine deleted from this device.";});
        controls.append(toggle,edit,remove);li.append(head);if(x.note)li.append(note);li.append(meta,controls);list.append(li);
      });
      $(".wt-phase226-count").textContent=items.length+" / "+LIMIT+" routines";$(".wt-phase226-add").disabled=items.length>=LIMIT;
    };
    const openEditor=item=>{editing=item?item.id:null;const form=editor.querySelector("form");form.reset();form.elements.name.value=item?.name||"";form.elements.note.value=item?.note||"";$("#wt-phase226-editor-title").textContent=item?"Edit routine":"Add a routine";$(".wt-phase226-editor-status").textContent="";editor.showModal();form.elements.name.focus();};
    trigger.addEventListener("click",()=>{render();dialog.showModal();});$(".wt-phase226-add").addEventListener("click",()=>openEditor(null));$(".wt-phase226-close").addEventListener("click",()=>dialog.close());$(".wt-phase226-done").addEventListener("click",()=>dialog.close());editor.querySelector(".wt-phase226-cancel").addEventListener("click",()=>editor.close());search.addEventListener("input",render);filter.addEventListener("change",render);
    editor.querySelector("form").addEventListener("submit",e=>{e.preventDefault();const f=e.currentTarget,name=clean(f.elements.name.value,80),note=clean(f.elements.note.value,240);if(!name){$(".wt-phase226-editor-status").textContent="Enter a routine name.";return;}const all=read(),at=all.findIndex(x=>x.id===editing);if(at>=0){all[at].name=name;all[at].note=note;}else{if(all.length>=LIMIT){$(".wt-phase226-editor-status").textContent="The list is full (50 routines). Delete one before adding another.";return;}all.unshift({id:makeId(),name,note,completed:[]});}if(!persist(all)){$(".wt-phase226-editor-status").textContent="Could not save. Check browser storage availability.";return;}editor.close();render();status.textContent="Routine saved locally.";});
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});editor.addEventListener("click",e=>{if(e.target===editor)editor.close();});render();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();