"use strict";
(() => {
 const page=document.getElementById("wt-marketplace-page"),shell=page?.querySelector(".wt-marketplace-shell");
 if(!page||!shell||page.dataset.phase237==="ready")return;page.dataset.phase237="ready";
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const section=make("section",undefined,"wt237-insights");section.setAttribute("aria-label","Marketplace business intelligence");
 const heading=make("div",undefined,"wt237-head");heading.append(make("div","WALTAJJII MARKETPLACE","wt237-eyebrow"),make("h3","Business insights"));section.append(heading);
 section.append(make("p","A private overview of orders received by your seller account. Completed order value is not verified payment or collected revenue.","wt237-note"));
 const controls=make("div",undefined,"wt237-controls"),select=make("select");select.setAttribute("aria-label","Reporting period");
 [["7d","Last 7 days"],["30d","Last 30 days"],["90d","Last 90 days"]].forEach(([v,t])=>{const o=make("option",t);o.value=v;select.append(o);});
 const refresh=make("button","Refresh","wt237-button");refresh.type="button";controls.append(select,refresh);section.append(controls);
 const status=make("p","Log in to view your business insights.","wt237-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");section.append(status);
 const kpis=make("div",undefined,"wt237-kpis"),daily=make("div",undefined,"wt237-daily"),top=make("div",undefined,"wt237-top");section.append(kpis,make("h4","Order activity"),daily,make("h4","Top listings by order requests"),top);shell.append(section);
 let token=null;
 const fmt=n=>new Intl.NumberFormat(undefined,{maximumFractionDigits:0}).format(Number(n||0));
 function metric(label,value){const card=make("div",undefined,"wt237-kpi");card.append(make("span",label),make("strong",value));return card;}
 async function load(){if(!token){status.textContent="Log in to view your business insights.";return;}status.textContent="Loading private insights…";section.setAttribute("aria-busy","true");try{
  const r=await fetch("/api/marketplace/insights?range="+encodeURIComponent(select.value),{headers:{Accept:"application/json",Authorization:"Bearer "+token},cache:"no-store"}),data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||"Could not load insights.");
  const s=data.summary||{};kpis.replaceChildren(metric("Orders",fmt(s.orders)),metric("Open",fmt(s.openOrders)),metric("Completed",fmt(s.completedOrders)),metric("Completion rate",fmt(s.completionRate)+"%"));
  (data.completedOrderValue||[]).forEach(v=>kpis.append(metric("Completed order value ("+v.currency+")",fmt(v.minorUnits/100))));
  daily.replaceChildren();const rows=data.daily||[],max=Math.max(1,...rows.map(x=>x.orders));if(!rows.length)daily.append(make("p","No order activity in this period.","wt237-empty"));else rows.forEach(x=>{const line=make("div",undefined,"wt237-day"),label=make("span",x.day),track=make("div",undefined,"wt237-track"),bar=make("span",undefined,"wt237-bar");bar.style.width=Math.max(2,x.orders/max*100)+"%";bar.setAttribute("aria-label",x.orders+" orders");track.append(bar);line.append(label,track,make("strong",fmt(x.orders)));daily.append(line);});
  top.replaceChildren();const items=data.topListings||[];if(!items.length)top.append(make("p","No listing orders to rank yet.","wt237-empty"));else items.forEach(x=>{const row=make("div",undefined,"wt237-listing");row.append(make("strong",x.title),make("span",x.orders+" orders · "+x.completedOrders+" completed"));top.append(row);});
  status.textContent="Updated "+new Date(data.generatedAt).toLocaleString()+". Private to your seller account.";
 }catch(e){status.textContent=e.message;}finally{section.removeAttribute("aria-busy");}}
 select.addEventListener("change",load);refresh.addEventListener("click",load);
 window.addEventListener("waltajjii:session",e=>{token=typeof e.detail?.token==="string"?e.detail.token:null;load();});
 window.WaltajjiiMarketplaceInsights={refresh:load};
})();
