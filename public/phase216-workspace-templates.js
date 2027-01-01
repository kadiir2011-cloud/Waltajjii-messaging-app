/* Phase 216: reusable private task and note templates for Quick Capture. */
"use strict";
(() => {
  const KEY="waltajjii-phase216-templates";
  const builtins=[
    {id:"task-meeting",kind:"task",name:"Meeting preparation",title:"Prepare for meeting",body:"Purpose:\nKey points:\nQuestions:\nFollow-up:",priority:"normal"},
    {id:"task-followup",kind:"task",name:"Follow-up",title:"Follow up: ",body:"Who or what:\nNext action:",priority:"normal"},
    {id:"task-project",kind:"task",name:"Project milestone",title:"Project milestone: ",body:"Expected outcome:\nNext steps:",priority:"high"},
    {id:"note-meeting",kind:"note",name:"Meeting notes",title:"Meeting notes",body:"Date and participants:\nAgenda:\nDecisions:\nAction items:"},
    {id:"note-reading",kind:"note",name:"Reading notes",title:"Reading notes",body:"Source:\nMain ideas:\nEvidence or quotations:\nQuestions:\nHow I will use this:"},
    {id:"note-idea",kind:"note",name:"Idea capture",title:"New idea",body:"The idea:\nWhy it matters:\nPossible next step:"}
  ];
  const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(v)?v.filter(x=>x&&typeof x.id==="string"&&typeof x.name==="string"&&["task","note"].includes(x.kind)&&typeof x.title==="string"&&typeof x.body==="string").slice(0,30):[];}catch{return [];}};
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const init=()=>{
    const dialog=document.querySelector(".wt-phase215-dialog");
    if(!dialog||dialog.dataset.phase216Ready==="true")return;
    dialog.dataset.phase216Ready="true";
    const form=dialog.querySelector(".wt-phase215-form"),kind=dialog.querySelector("#wt-phase215-type"),title=dialog.querySelector("#wt-phase215-title-input"),body=dialog.querySelector("#wt-phase215-body"),due=dialog.querySelector("#wt-phase215-due"),priority=dialog.querySelector("#wt-phase215-priority"),status=dialog.querySelector(".wt-phase215-status");
    if(!form||!kind||!title||!body||!status)return;
    const area=document.createElement("div");area.className="wt-phase216-template-tools";
    area.innerHTML='<label for="wt-phase216-template">Start from a template (optional)</label><div class="wt-phase216-template-row"><select id="wt-phase216-template"><option value="">Choose a template…</option></select><button type="button" class="wt-phase216-apply">Use template</button></div><div class="wt-phase216-template-row"><button type="button" class="wt-phase216-save">Save current as template</button><button type="button" class="wt-phase216-delete" disabled>Delete selected saved template</button></div><p class="wt-phase216-hint">Templates are stored privately in this browser. Built-in templates cannot be deleted.</p>';
    form.insertBefore(area,form.firstChild);
    const select=area.querySelector("select"),apply=area.querySelector(".wt-phase216-apply"),save=area.querySelector(".wt-phase216-save"),remove=area.querySelector(".wt-phase216-delete");
    const render=()=>{
      const selected=select.value;select.replaceChildren(new Option("Choose a template…",""));
      for(const item of builtins){if(item.kind===kind.value)select.add(new Option(item.name,item.id));}
      for(const item of read()){if(item.kind===kind.value)select.add(new Option(item.name,item.id));}
      select.value=[...select.options].some(o=>o.value===selected)?selected:"";
      remove.disabled=!read().some(x=>x.id===select.value);
    };
    const find=()=>[...builtins,...read()].find(x=>x.id===select.value);
    kind.addEventListener("change",render);
    select.addEventListener("change",()=>{remove.disabled=!read().some(x=>x.id===select.value);});
    apply.addEventListener("click",()=>{
      const item=find();if(!item){status.textContent="Choose a template first.";return;}
      title.value=item.title;body.value=item.body;kind.value=item.kind;
      if(item.kind==="task"){if(priority&&item.priority)priority.value=item.priority;if(due)due.value=item.due||"";}
      kind.dispatchEvent(new Event("change",{bubbles:true}));render();status.textContent="Template applied. Edit the fields before saving.";
      title.focus();
    });
    save.addEventListener("click",()=>{
      const name=clean(window.prompt("Name this template (up to 50 characters):"),50);
      if(!name)return;
      const list=read();if(list.length>=30){status.textContent="You can save up to 30 custom templates. Delete one before adding another.";return;}
      list.push({id:"custom-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7),kind:kind.value,name,title:clean(title.value,120),body:clean(body.value,5000),priority:priority?.value||"normal",due:due?.value||""});
      try{localStorage.setItem(KEY,JSON.stringify(list));render();status.textContent="Template saved privately in this browser.";}catch{status.textContent="Could not save the template. Browser storage may be unavailable.";}
    });
    remove.addEventListener("click",()=>{
      const item=find();if(!item||!read().some(x=>x.id===item.id))return;
      try{localStorage.setItem(KEY,JSON.stringify(read().filter(x=>x.id!==item.id)));render();status.textContent="Saved template deleted. Existing tasks and notes were not changed.";}catch{status.textContent="Could not update saved templates.";}
    });
    render();
  };
  const observer=new MutationObserver(init);observer.observe(document.body,{childList:true,subtree:true});init();
})();
