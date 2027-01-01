/* Phase 224: private, device-local decision journal. */
"use strict";
(() => {
  const KEY="waltajjii-phase224-decision-journal", LIMIT=100;
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.slice(0,LIMIT).filter(x=>x&&typeof x==="object"):[];}catch{return[];}};
  const persist=items=>{try{localStorage.setItem(KEY,JSON.stringify(items.slice(0,LIMIT)));return true;}catch{return false;}};
  const makeId=()=> "d-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
  const validDate=s=>!s||(/^\d{4}-\d{2}-\d{2}$/.test(s)&&(()=>{const d=new Date(s+"T00:00:00");return !Number.isNaN(d.getTime())&&d.getFullYear()===+s.slice(0,4)&&d.getMonth()+1===+s.slice(5,7)&&d.getDate()===+s.slice(8,10);})());
  const init=()=>{
    if(document.documentElement.dataset.phase224Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase224Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase224-trigger";trigger.textContent="Decision journal";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open private decision journal");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase224-dialog";dialog.setAttribute("aria-labelledby","wt-phase224-title");
    dialog.innerHTML=`<header><div><p class="wt-phase224-eyebrow">PRIVATE WORKSPACE</p><h2 id="wt-phase224-title">Decision journal</h2><p>Capture important choices, the reasoning behind them, and what happened next.</p></div><button type="button" class="wt-phase224-close" aria-label="Close decision journal">×</button></header>
      <section><p class="wt-phase224-privacy">Entries stay in this browser on this device. They are not uploaded or synced. Keep sensitive information out of entries on shared devices.</p>
      <div class="wt-phase224-tools"><label for="wt-phase224-search">Search decisions</label><input id="wt-phase224-search" type="search" maxlength="100" placeholder="Search title, context or outcome"><select id="wt-phase224-filter" aria-label="Filter decisions"><option value="all">All decisions</option><option value="review">Needs review</option><option value="closed">Reviewed</option></select></div>
      <button type="button" class="wt-phase224-add">＋ Record a decision</button><ul class="wt-phase224-list" aria-label="Saved decisions"></ul><p class="wt-phase224-status" role="status" aria-live="polite"></p></section>
      <footer><span class="wt-phase224-count"></span><button type="button" class="wt-phase224-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),list=$(".wt-phase224-list"),status=$(".wt-phase224-status"),search=$("#wt-phase224-search"),filter=$("#wt-phase224-filter");
    const editor=document.createElement("dialog");editor.className="wt-phase224-editor";editor.setAttribute("aria-labelledby","wt-phase224-editor-title");
    editor.innerHTML=`<form method="dialog" class="wt-phase224-form"><h3 id="wt-phase224-editor-title">Record a decision</h3>
      <label>Decision title <input name="title" maxlength="120" required></label>
      <label>Context / problem <textarea name="context" maxlength="1200" rows="3"></textarea></label>
      <label>Options considered <textarea name="options" maxlength="1200" rows="3"></textarea></label>
      <label>Choice and reasoning <textarea name="reason" maxlength="1600" rows="3" required></textarea></label>
      <label>Outcome / follow-up <textarea name="outcome" maxlength="1200" rows="3"></textarea></label>
      <label>Review date <input name="reviewDate" type="date"></label>
      <p class="wt-phase224-editor-status" role="status" aria-live="polite"></p><div class="wt-phase224-editor-actions"><button type="button" class="wt-phase224-cancel">Cancel</button><button type="submit" class="wt-phase224-save">Save decision</button></div></form>`;
    document.body.append(editor);
    let editing=null;
    const render=()=>{
      const q=search.value.trim().toLocaleLowerCase(),mode=filter.value,items=read().sort((a,b)=>(b.updatedAt||"").localeCompare(a.updatedAt||""));
      const visible=items.filter(x=>(mode==="all"||(mode==="review"&&x.status!=="reviewed")||(mode==="closed"&&x.status==="reviewed"))&&(!q||[x.title,x.context,x.options,x.reason,x.outcome].some(v=>clean(v,1600).toLocaleLowerCase().includes(q))));
      list.replaceChildren();
      if(!visible.length){const li=document.createElement("li");li.className="wt-phase224-empty";li.textContent=items.length?"No decisions match this view.":"Your decision journal is empty. Record a choice when you want to remember the reasoning.";list.append(li);}
      visible.forEach(x=>{
        const li=document.createElement("li"),head=document.createElement("div"),title=document.createElement("strong"),tag=document.createElement("span"),reason=document.createElement("p"),meta=document.createElement("p"),buttons=document.createElement("div"),edit=document.createElement("button"),toggle=document.createElement("button"),remove=document.createElement("button");
        li.className="wt-phase224-item";head.className="wt-phase224-item-head";title.textContent=x.title;tag.className="wt-phase224-tag";tag.textContent=x.status==="reviewed"?"Reviewed":"Needs review";head.append(title,tag);
        reason.className="wt-phase224-reason";reason.textContent=x.reason;meta.className="wt-phase224-meta";meta.textContent=(x.reviewDate?"Review date: "+x.reviewDate+" · ":"")+"Updated "+(x.updatedAt||"");
        buttons.className="wt-phase224-actions";edit.type=toggle.type=remove.type="button";edit.textContent="Edit";toggle.textContent=x.status==="reviewed"?"Reopen":"Mark reviewed";remove.textContent="Delete";
        edit.addEventListener("click",()=>openEditor(x));toggle.addEventListener("click",()=>{const all=read(),at=all.findIndex(y=>y.id===x.id);if(at>=0){all[at].status=all[at].status==="reviewed"?"open":"reviewed";all[at].updatedAt=new Date().toISOString().slice(0,10);persist(all);render();}});
        remove.addEventListener("click",()=>{if(!window.confirm("Delete this decision entry?"))return;persist(read().filter(y=>y.id!==x.id));render();status.textContent="Decision deleted from this device.";});
        buttons.append(edit,toggle,remove);li.append(head,reason,meta,buttons);list.append(li);
      });
      $(".wt-phase224-count").textContent=items.length+" / "+LIMIT+" entries";status.textContent="Showing "+visible.length+" decision"+(visible.length===1?"":"s")+".";
      $(".wt-phase224-add").disabled=items.length>=LIMIT;
    };
    const openEditor=item=>{
      editing=item?item.id:null;const form=editor.querySelector("form");form.reset();form.elements.title.value=item?.title||"";form.elements.context.value=item?.context||"";form.elements.options.value=item?.options||"";form.elements.reason.value=item?.reason||"";form.elements.outcome.value=item?.outcome||"";form.elements.reviewDate.value=item?.reviewDate||"";
      $("#wt-phase224-editor-title").textContent=item?"Edit decision":"Record a decision";editor.querySelector(".wt-phase224-editor-status").textContent="";editor.showModal();form.elements.title.focus();
    };
    trigger.addEventListener("click",()=>{render();dialog.showModal();});
    $(".wt-phase224-add").addEventListener("click",()=>openEditor(null));$(".wt-phase224-close").addEventListener("click",()=>dialog.close());$(".wt-phase224-done").addEventListener("click",()=>dialog.close());
    editor.querySelector(".wt-phase224-cancel").addEventListener("click",()=>editor.close());search.addEventListener("input",render);filter.addEventListener("change",render);
    editor.querySelector("form").addEventListener("submit",e=>{
      e.preventDefault();const f=e.currentTarget,entry={id:editing||makeId(),title:clean(f.elements.title.value,120),context:clean(f.elements.context.value,1200),options:clean(f.elements.options.value,1200),reason:clean(f.elements.reason.value,1600),outcome:clean(f.elements.outcome.value,1200),reviewDate:clean(f.elements.reviewDate.value,10),status:"open",updatedAt:new Date().toISOString().slice(0,10)};
      if(!entry.title||!entry.reason||!validDate(entry.reviewDate)){editor.querySelector(".wt-phase224-editor-status").textContent="Enter a title, reasoning and a valid review date.";return;}
      const all=read(),at=all.findIndex(x=>x.id===entry.id);if(at>=0){entry.status=all[at].status;all[at]=entry;}else{if(all.length>=LIMIT){editor.querySelector(".wt-phase224-editor-status").textContent="The journal is full (100 entries). Delete an entry before adding another.";return;}all.unshift(entry);}
      if(!persist(all)){editor.querySelector(".wt-phase224-editor-status").textContent="Could not save. Check browser storage availability.";return;}
      editor.close();render();status.textContent="Decision saved locally.";
    });
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});editor.addEventListener("click",e=>{if(e.target===editor)editor.close();});
    render();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
  new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();