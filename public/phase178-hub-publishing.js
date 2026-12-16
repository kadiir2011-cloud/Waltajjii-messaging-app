"use strict";
(() => {
  const root = document.getElementById("wt-hub-publishing-page");
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = "true";
  const form = root.querySelector("#wt-hub-publish-form");
  const list = root.querySelector("#wt-hub-publications");
  const status = root.querySelector("#wt-hub-status");
  const kind = root.querySelector("#wt-hub-kind-filter");
  const mine = root.querySelector("#wt-hub-mine");
  const admin = root.querySelector("#wt-hub-admin");
  const adminList = root.querySelector("#wt-hub-admin-list");
  const submit = form.querySelector('[type="submit"]');
  let token = null, editingId = null, offset = 0;
  const el = (tag, cls, value) => { const n=document.createElement(tag); if(cls)n.className=cls; if(value!==undefined)n.textContent=String(value); return n; };
  const api = async (url, options={}) => {
    if (!token) throw new Error("Please log in to use Waltajjii Hub.");
    const headers={Accept:"application/json",Authorization:"Bearer "+token,...(options.headers||{})};
    if(options.body) headers["Content-Type"]="application/json";
    const response=await fetch(url,{...options,headers,cache:"no-store"});
    const payload=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(payload.error||"The request could not be completed.");
    return payload;
  };
  const message=(text,error=false)=>{status.textContent=text;status.dataset.kind=error?"error":"info";};
  const dateLabel=value=>{if(!value)return "";const d=new Date(value);return Number.isNaN(d.getTime())?"":d.toLocaleString();};
  const load=async()=>{
    if(!token){list.replaceChildren(el("p","wt-hub-empty","Log in to browse approved events, services and opportunities."));return;}
    try{
      const p=new URLSearchParams({limit:"30",offset:"0"});if(kind.value)p.set("kind",kind.value);
      const data=await api("/api/hub/publications?"+p);
      list.replaceChildren();
      if(!data.publications.length)list.append(el("p","wt-hub-empty","No approved publications found yet. Be the first to contribute."));
      data.publications.forEach(item=>{
        const card=el("article","wt-hub-card"), heading=el("h3","",item.title), meta=el("p","wt-hub-meta",[item.kind,item.category,item.location].filter(Boolean).join(" · "));
        const description=el("p","wt-hub-description",item.description);
        const details=el("p","wt-hub-meta",[item.startsAt&&("Starts: "+dateLabel(item.startsAt)),item.endsAt&&("Ends: "+dateLabel(item.endsAt)),item.deadlineAt&&("Deadline: "+dateLabel(item.deadlineAt))].filter(Boolean).join(" · "));
        card.append(heading,meta,description);if(details.textContent)card.append(details);
        if(item.contact)card.append(el("p","wt-hub-meta","Contact: "+item.contact));
        if(item.link){const a=el("a","wt-hub-external","More information");a.href=item.link;a.target="_blank";a.rel="noopener noreferrer";card.append(a);}
        const report=el("button","wt-hub-secondary","Report");report.type="button";report.addEventListener("click",async()=>{const reason=window.prompt("Why are you reporting this publication?");if(!reason)return;try{await api("/api/hub/publications/"+item.id+"/reports",{method:"POST",body:JSON.stringify({reason})});message("Report sent to administrators.");}catch(e){message(e.message,true);}});card.append(report);
        list.append(card);
      });
    }catch(e){message(e.message,true);}
  };
  const loadMine=async()=>{
    mine.replaceChildren();
    try{const data=await api("/api/hub/publications/mine");
      if(!data.publications.length){mine.append(el("p","wt-hub-empty","You have not submitted anything yet."));return;}
      data.publications.forEach(item=>{
        const card=el("article","wt-hub-own-card"),head=el("strong","",item.title),state=el("span","wt-hub-status-pill",item.status);
        const edit=el("button","wt-hub-secondary","Edit"),remove=el("button","wt-hub-secondary","Delete");
        edit.type=remove.type="button";
        edit.addEventListener("click",()=>{editingId=item.id;for(const field of ["kind","title","description","category","location","contact","link"])form.elements[field].value=item[field]||"";for(const [field,value] of [["startsAt",item.startsAt],["endsAt",item.endsAt],["deadlineAt",item.deadlineAt]])form.elements[field].value=value?new Date(value).toISOString().slice(0,16):"";submit.textContent="Save changes";form.scrollIntoView({behavior:"smooth",block:"start"});});
        remove.addEventListener("click",async()=>{if(!window.confirm("Delete this submission?"))return;try{await api("/api/hub/publications/"+item.id,{method:"DELETE"});message("Submission deleted.");await loadMine();await load();}catch(e){message(e.message,true);}});
        card.append(head,state,edit,remove);if(item.moderationNote)card.append(el("p","wt-hub-moderation-note",item.moderationNote));mine.append(card);
      });
    }catch(e){mine.append(el("p","wt-hub-empty",e.message));}
  };
  const loadAdmin=async()=>{
    adminList.replaceChildren();
    try{const data=await api("/api/hub/publications/admin/queue");admin.hidden=false;
      if(!data.publications.length)adminList.append(el("p","wt-hub-empty","No submissions are waiting for review."));
      data.publications.forEach(item=>{
        const card=el("article","wt-hub-admin-card");card.append(el("h4","",item.title),el("p","wt-hub-meta",item.kind+" · by "+item.authorUsername),el("p","",item.description));
        ["approved","rejected","hidden"].forEach(decision=>{const b=el("button","wt-hub-secondary",decision[0].toUpperCase()+decision.slice(1));b.type="button";b.addEventListener("click",async()=>{try{const note=decision==="approved"?"":(window.prompt("Moderation note (shown privately to the author):")||"");await api("/api/hub/publications/admin/"+item.id+"/moderation",{method:"PATCH",body:JSON.stringify({status:decision,note})});message("Publication "+decision+".");await loadAdmin();await loadMine();await load();}catch(e){message(e.message,true);}});card.append(b);});
        adminList.append(card);
      });
    }catch(e){admin.hidden=true;}
  };
  form.addEventListener("submit",async event=>{
    event.preventDefault();if(!token){message("Please log in before publishing.",true);return;}
    const f=new FormData(form), body=Object.fromEntries(f.entries());
    for(const field of ["startsAt","endsAt","deadlineAt"])body[field]=body[field]?new Date(body[field]).toISOString():null;
    submit.disabled=true;
    try{const url=editingId?"/api/hub/publications/"+editingId:"/api/hub/publications";
      await api(url,{method:editingId?"PATCH":"POST",body:JSON.stringify(body)});
      editingId=null;form.reset();submit.textContent="Submit for review";
      message("Submitted successfully. Administrators review every submission before it appears publicly.");
      await loadMine();await loadAdmin();await load();
    }catch(e){message(e.message,true);}finally{submit.disabled=false;}
  });
  kind.addEventListener("change",load);
  root.querySelector("#wt-hub-refresh").addEventListener("click",()=>{load();loadMine();loadAdmin();});
  window.addEventListener("waltajjii:session",event=>{
    token=typeof event.detail?.token==="string"?event.detail.token:null;
    if(token){load();loadMine();loadAdmin();}else{list.replaceChildren(el("p","wt-hub-empty","Log in to browse the Waltajjii Hub."));mine.replaceChildren();admin.hidden=true;}
  });
  load();
})();