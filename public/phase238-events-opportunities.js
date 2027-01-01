"use strict";
(() => {
 const root=document.getElementById("wt-hub-posts-page");
 const shell=root?.querySelector(".wt-hub-posts-shell");
 if(!root||!shell||root.dataset.phase238==="ready")return;
 root.dataset.phase238="ready";
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const panel=el("section","wt238-discovery");panel.setAttribute("aria-labelledby","wt238-title");
 const head=el("div","wt238-heading");head.append(el("p","wt238-eyebrow","WALTAJJII HUB · DISCOVER"),el("h3","","Events & opportunities"),el("p","wt238-intro","Find upcoming community events and time-sensitive opportunities across Ethiopia and beyond."));
 const controls=el("div","wt238-controls");
 const kind=el("select");kind.setAttribute("aria-label","Listing type");[["event","Events"],["opportunity","Opportunities"]].forEach(([v,t])=>{const o=el("option","",t);o.value=v;kind.append(o);});
 const scope=el("select");scope.setAttribute("aria-label","Date range");
 [["upcoming","Upcoming only"],["all","All dates"],["soon","Closing soon (30 days)"]].forEach(([v,t])=>{const o=el("option","",t);o.value=v;scope.append(o);});
 const query=el("input");query.type="search";query.maxLength=80;query.placeholder="Search title or details";query.setAttribute("aria-label","Search events and opportunities");
 const location=el("input");location.type="search";location.maxLength=100;location.placeholder="Filter by location";location.setAttribute("aria-label","Filter by location");
 const category=el("input");category.type="search";category.maxLength=80;category.placeholder="Filter by category";category.setAttribute("aria-label","Filter by category");
 const reload=el("button","wt238-refresh","Refresh");reload.type="button";
 controls.append(kind,scope,query,location,category,reload);
 const status=el("p","wt238-status","Loading approved community listings…");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const cards=el("div","wt238-grid");cards.setAttribute("aria-live","polite");
 panel.append(head,controls,status,cards);
 const oldTabs=shell.querySelector('[data-hub-kind="event"]')?.parentElement;
 shell.insertBefore(panel,oldTabs||shell.firstChild);
 let token=null,items=[],timer=null;
 const api=async(url,options={})=>{
  if(typeof window.WaltajjiiApi==="function")return window.WaltajjiiApi(url,options);
  const headers={Accept:"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(options.headers||{})};
  if(options.body)headers["Content-Type"]="application/json";
  const r=await fetch(url,{...options,headers,cache:"no-store"}),data=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(data.error||"Could not load Hub listings.");return data;
 };
 const date=v=>{if(!v)return null;const d=new Date(v);return Number.isNaN(d.getTime())?null:d;};
 const fmt=v=>{const d=date(v);return d?new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(d):"Date not provided";};
 const days=v=>{const d=date(v);return d?Math.ceil((d.getTime()-Date.now())/86400000):null;};
 const cleanICS=v=>String(v||"").replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
 const stamp=d=>d.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
 function addCalendar(p){
  const start=date(p.startsAt);if(!start)return;
  const end=date(p.endsAt)||new Date(start.getTime()+3600000);
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Waltajjii//Events//EN","CALSCALE:GREGORIAN","BEGIN:VEVENT","UID:waltajjii-"+p.id+"@waltajjii","DTSTAMP:"+stamp(new Date()),"DTSTART:"+stamp(start),"DTEND:"+stamp(end),"SUMMARY:"+cleanICS(p.title),"DESCRIPTION:"+cleanICS(p.description),"LOCATION:"+cleanICS([p.venue,p.location].filter(Boolean).join(", ")),"END:VEVENT","END:VCALENDAR"];
  const blob=new Blob([lines.join("\r\n")],"text/calendar;charset=utf-8"),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="waltajjii-event-"+p.id+".ics";a.click();URL.revokeObjectURL(url);
 }
 function card(p){
  const article=el("article","wt238-card"),badge=el("span","wt238-kind",p.kind==="event"?"COMMUNITY EVENT":"OPPORTUNITY");
  const title=el("h4","",p.title),meta=el("p","wt238-meta",[p.category,p.location,p.venue].filter(Boolean).join(" · "));
  article.append(badge,title,meta,el("p","wt238-description",p.description||"No description supplied."));
  if(p.kind==="event"){
   const d=date(p.startsAt),when=el("p","wt238-date", "Starts: "+fmt(p.startsAt));article.append(when);
   if(d&&d.getTime()<Date.now())article.append(el("span","wt238-expired","This event date has passed"));
   const counts=el("p","wt238-meta","Going: "+(p.rsvp?.going||0)+" · Interested: "+(p.rsvp?.interested||0));article.append(counts);
   const actions=el("div","wt238-actions");
   const cal=el("button","wt238-secondary","Add to calendar");cal.type="button";cal.disabled=!d||d.getTime()<Date.now();cal.addEventListener("click",()=>addCalendar(p));actions.append(cal);
   for(const [label,response] of [["I'm going","going"],["Interested","interested"]]){const b=el("button","wt238-secondary",label);b.type="button";b.addEventListener("click",async()=>{b.disabled=true;try{await api("/api/hub/posts/"+encodeURIComponent(p.id)+"/rsvp",{method:"POST",body:JSON.stringify({response})});status.textContent="Your RSVP has been saved.";await load();}catch(e){status.textContent=e.message;}finally{b.disabled=false;}});actions.append(b);}
   article.append(actions);
  }else{
   const remaining=days(p.deadline),deadline=el("p","wt238-date", "Application deadline: "+fmt(p.deadline));
   if(remaining!==null){deadline.append(" · "+(remaining<0?"Closed":remaining===0?"Due today":remaining+" days left"));if(remaining<0)deadline.classList.add("wt238-expired");else if(remaining<=7)deadline.classList.add("wt238-urgent");}
   article.append(deadline);
   const actions=el("div","wt238-actions");
   if(p.url){const a=el("a","wt238-apply","View application / details");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";actions.append(a);}
   if(p.contact)actions.append(el("span","wt238-contact","Contact: "+p.contact));
   article.append(actions);
  }
  if(p.url&&p.kind==="event"){const a=el("a","wt238-link","More event information");a.href=p.url;a.target="_blank";a.rel="noopener noreferrer";article.append(a);}
  article.append(el("p","wt238-author","Shared by "+(p.author||"Waltajjii member")+" · Administrator-reviewed listing"));
  return article;
 }
 function filtered(){
  const q=query.value.trim().toLocaleLowerCase(),loc=location.value.trim().toLocaleLowerCase(),cat=category.value.trim().toLocaleLowerCase(),now=Date.now();
  return items.filter(p=>{
   const d=date(kind.value==="event"?p.startsAt:p.deadline),past=d&&d.getTime()<now;
   if(scope.value==="upcoming"&&kind.value==="event"&&past)return false;
   if(scope.value==="soon"&&kind.value==="opportunity"&&(!d||d.getTime()<now||d.getTime()>now+30*86400000))return false;
   if(scope.value==="soon"&&kind.value==="event")return false;
   if(scope.value==="all"&&kind.value==="event")return true;
   const text=[p.title,p.description,p.category,p.location,p.venue].join(" ").toLocaleLowerCase();
   return (!q||text.includes(q))&&(!loc||[p.location,p.venue].join(" ").toLocaleLowerCase().includes(loc))&&(!cat||String(p.category||"").toLocaleLowerCase().includes(cat));
  }).filter(p=>{
   const q=query.value.trim().toLocaleLowerCase(),loc=location.value.trim().toLocaleLowerCase(),cat=category.value.trim().toLocaleLowerCase();
   const text=[p.title,p.description,p.category,p.location,p.venue].join(" ").toLocaleLowerCase();
   return (!q||text.includes(q))&&(!loc||[p.location,p.venue].join(" ").toLocaleLowerCase().includes(loc))&&(!cat||String(p.category||"").toLocaleLowerCase().includes(cat));
  }).sort((a,b)=>(date(kind.value==="event"?a.startsAt:a.deadline)?.getTime()||Infinity)-(date(kind.value==="event"?b.startsAt:b.deadline)?.getTime()||Infinity));
 }
 function render(){
  const list=filtered();cards.replaceChildren();
  if(!list.length){cards.append(el("p","wt238-empty",kind.value==="event"?"No matching upcoming events. Try All dates or broaden your filters.":"No matching opportunities. Try a different category or location."));}
  else list.forEach(p=>cards.append(card(p)));
  status.textContent=list.length+" approved "+(kind.value==="event"?"events":"opportunities")+" shown · Sorted by "+(kind.value==="event"?"start date":"application deadline")+".";
 }
 async function load(){
  status.textContent="Loading approved "+(kind.value==="event"?"events":"opportunities")+"…";cards.replaceChildren();
  try{const data=await api("/api/hub/posts?kind="+encodeURIComponent(kind.value)+"&limit=30");items=Array.isArray(data.posts)?data.posts:[];render();}
  catch(e){status.textContent=e.message;cards.append(el("p","wt238-empty","Hub listings are temporarily unavailable. Please try again."));}
 }
 function debounce(){clearTimeout(timer);timer=setTimeout(render,180);}
 kind.addEventListener("change",()=>{scope.value=kind.value==="event"?"upcoming":"soon";load();});
 scope.addEventListener("change",render);[query,location,category].forEach(x=>x.addEventListener("input",debounce));reload.addEventListener("click",load);
 window.addEventListener("waltajjii:session",e=>{token=typeof e.detail?.token==="string"?e.detail.token:null;});
 window.WaltajjiiEventsOpportunities={refresh:load};
 scope.value="upcoming";load();
})();