/* Phase 215: unified quick capture into existing private Planner or Notes stores. */
"use strict";
(() => {
  const PLANNER="waltajjii-phase205-planner", NOTES="waltajjii-phase207-notes";
  const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const init=()=>{
    if(document.documentElement.dataset.phase215Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase215Ready="true";
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase215-trigger";trigger.textContent="Quick capture";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Quickly add a task or note");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase215-dialog";dialog.setAttribute("aria-labelledby","wt-phase215-title");
    dialog.innerHTML=`<header><div><p class="wt-phase215-eyebrow">YOUR PRIVATE WORKSPACE</p><h2 id="wt-phase215-title">Quick capture</h2><p>Save a task or note without opening another workspace.</p></div><button type="button" class="wt-phase215-close" aria-label="Close quick capture">×</button></header><section><p class="wt-phase215-privacy">Saved on this device using your existing Planner and Notes data. Nothing is uploaded or synced.</p><form class="wt-phase215-form"><label for="wt-phase215-type">Save as</label><select id="wt-phase215-type" name="kind"><option value="task">Planner task</option><option value="note">Private note</option></select><label for="wt-phase215-title-input">Title</label><input id="wt-phase215-title-input" name="title" maxlength="120" required placeholder="A short, clear title"><label for="wt-phase215-body" class="wt-phase215-body-label">Note content (for notes)</label><textarea id="wt-phase215-body" name="body" rows="4" maxlength="5000" placeholder="Add useful details..."></textarea><div class="wt-phase215-task-fields"><label for="wt-phase215-due">Due date (optional)</label><input id="wt-phase215-due" name="due" type="date"><label for="wt-phase215-priority">Priority</label><select id="wt-phase215-priority" name="priority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div><div class="wt-phase215-actions"><button type="submit">Save</button><button type="button" class="wt-phase215-cancel">Cancel</button></div></form><p class="wt-phase215-status" role="status" aria-live="polite"></p></section><footer><button type="button" class="wt-phase215-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),form=$(".wt-phase215-form"),kind=$("#wt-phase215-type"),taskFields=$(".wt-phase215-task-fields"),body=$("#wt-phase215-body"),bodyLabel=$(".wt-phase215-body-label"),due=$("#wt-phase215-due"),priority=$("#wt-phase215-priority");
    const sync=()=>{const task=kind.value==="task";taskFields.hidden=!task;bodyLabel.hidden=task;body.disabled=task;body.placeholder="Write your note...";due.disabled=!task;priority.disabled=!task;};
    kind.addEventListener("change",sync);
    form.addEventListener("submit",event=>{
      event.preventDefault();const savedKind=kind.value,title=clean(form.elements.title.value,120),details=clean(body.value,5000),now=Date.now();
      if(!title){form.elements.title.focus();return;}
      try{
        if(savedKind==="task"){
          let data={tasks:[],notes:""},raw=localStorage.getItem(PLANNER);
          if(raw!==null){data=JSON.parse(raw);if(!data||typeof data!=="object"||Array.isArray(data)||!Array.isArray(data.tasks))throw new Error("format");}
          if(data.tasks.length>=100){$(".wt-phase215-status").textContent="Planner limit reached (100 tasks). Remove a task before adding another.";return;}
          data.tasks.push({id:"task-"+now.toString(36)+"-"+Math.random().toString(36).slice(2,8),title,due:/^\\d{4}-\\d{2}-\\d{2}$/.test(due.value)?due.value:"",priority:["low","normal","high"].includes(priority.value)?priority.value:"normal",done:false,createdAt:now});
          localStorage.setItem(PLANNER,JSON.stringify(data));
        }else{
          let notes=[],raw=localStorage.getItem(NOTES);
          if(raw!==null){notes=JSON.parse(raw);if(!Array.isArray(notes))throw new Error("format");}
          if(notes.length>=200){$(".wt-phase215-status").textContent="Notes limit reached (200). Remove a note before adding another.";return;}
          notes.unshift({id:"note-"+now.toString(36)+"-"+Math.random().toString(36).slice(2,8),title,body:details,category:"Quick capture",pinned:false,updatedAt:now});
          localStorage.setItem(NOTES,JSON.stringify(notes));
        }
        form.reset();sync();$(".wt-phase215-status").textContent=savedKind==="task"?"Task saved to My Planner on this device.":"Note saved to My Notes on this device.";
      }catch{$(".wt-phase215-status").textContent="Could not save: the existing workspace data is unreadable or browser storage is unavailable. Open Workspace health and back up your data before making changes.";}
    });
    const close=()=>dialog.close();trigger.addEventListener("click",()=>{form.reset();sync();$(".wt-phase215-status").textContent="";dialog.showModal();$("#wt-phase215-title-input").focus();});$(".wt-phase215-close").addEventListener("click",close);$(".wt-phase215-cancel").addEventListener("click",close);$(".wt-phase215-done").addEventListener("click",close);dialog.addEventListener("click",e=>{if(e.target===dialog)close();});sync();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
