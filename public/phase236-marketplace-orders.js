"use strict";
/* Phase 236 — Marketplace orders. Orders are requests and status records, never payment records. */
(() => {
 const page=document.getElementById("wt-marketplace-page");if(!page||page.dataset.phase236==="ready")return;page.dataset.phase236="ready";
 const results=page.querySelector("#wt-marketplace-results"),shell=page.querySelector(".wt-marketplace-shell");let token=null,role="buyer",observer=null;
 const make=(tag,text,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
 const panel=make("section",undefined,"wt236-orders");panel.setAttribute("aria-label","Marketplace orders");
 const head=make("div",undefined,"wt236-orders-head");head.append(make("div",undefined,"wt236-orders-title"));
 head.firstChild.append(make("p","WALTAJJII MARKETPLACE","wt236-eyebrow"),make("h3","Orders & transactions"));
 const tabs=make("div",undefined,"wt236-tabs");
 const buyerTab=make("button","My purchases","wt236-tab"),sellerTab=make("button","Incoming orders","wt236-tab");
 buyerTab.type=sellerTab.type="button";buyerTab.setAttribute("aria-pressed","true");sellerTab.setAttribute("aria-pressed","false");tabs.append(buyerTab,sellerTab);
 const status=make("p","Log in to manage your Marketplace orders.","wt236-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const list=make("div",undefined,"wt236-order-list");panel.append(head,tabs,status,list);shell?.append(panel);
 const say=(message,kind="info")=>{status.textContent=message;status.dataset.kind=kind;};
 async function api(url,options={}){const response=await fetch(url,{...options,headers:{Accept:"application/json",Authorization:"Bearer "+token,...(options.body?{"Content-Type":"application/json"}:{})},cache:"no-store"});const data=await response.json().catch(()=>({}));if(!response.ok){const e=new Error(data.error||"Order request failed.");e.status=response.status;throw e;}return data;}
 const money=o=>o.priceType==="free"?"Free":((Number(o.unitPriceMinor||0)/100).toFixed(2)+" "+(o.currencyCode||"ETB"));
 const label=s=>({pending:"Awaiting seller",accepted:"Accepted",ready_for_collection:"Ready for collection",completed:"Completed",declined:"Declined",cancelled:"Cancelled"}[s]||s);
 function actionButton(text,next,order){const btn=make("button",text,"wt236-action");btn.type="button";btn.addEventListener("click",async()=>{btn.disabled=true;try{await api("/api/marketplace/orders/"+encodeURIComponent(order.id)+"/status",{method:"POST",body:JSON.stringify({status:next})});say("Order updated: "+label(next)+". No payment has been collected.","success");await load();}catch(e){say(e.message,"error");btn.disabled=false;}});return btn;}
 function renderOrder(order){
  const card=make("article",undefined,"wt236-order-card");const top=make("div",undefined,"wt236-order-top");top.append(make("h4",order.listingTitle),make("span",label(order.status),"wt236-status-pill"));card.append(top);
  card.append(make("p",money(order)+" · Quantity 1 · Order #"+order.id,"wt236-order-meta"));
  card.append(make("p",(role==="buyer"?"Seller: "+order.sellerUsername:"Buyer: "+order.buyerUsername),"wt236-order-meta"));
  if(order.buyerNote)card.append(make("p","Buyer note: "+order.buyerNote,"wt236-note"));
  const timeline=make("ol",undefined,"wt236-timeline");(order.history||[]).forEach(event=>{const item=make("li");item.append(make("strong",label(event.toStatus)),make("span",new Date(event.createdAt+"Z").toLocaleString()),...(event.note?[make("p",event.note)]:[]));timeline.append(item);});card.append(timeline);
  const actions=make("div",undefined,"wt236-actions");
  if(role==="buyer"&&["pending","accepted"].includes(order.status))actions.append(actionButton("Cancel request","cancelled",order));
  if(role==="seller"&&order.status==="pending"){actions.append(actionButton("Accept","accepted",order),actionButton("Decline","declined",order));}
  if(role==="seller"&&order.status==="accepted")actions.append(actionButton("Mark ready for collection","ready_for_collection",order),actionButton("Cancel","cancelled",order));
  if(role==="seller"&&order.status==="ready_for_collection")actions.append(actionButton("Mark completed","completed",order),actionButton("Cancel","cancelled",order));
  if(actions.childElementCount)card.append(actions);return card;
 }
 async function load(){if(!token){list.replaceChildren();say("Log in to view your purchases and incoming orders.","warning");return;}list.setAttribute("aria-busy","true");try{const data=await api("/api/marketplace/orders?role="+role);const orders=Array.isArray(data.orders)?data.orders:[];list.replaceChildren();if(!orders.length)list.append(make("p",role==="buyer"?"You have not placed any Marketplace orders yet.":"You have no incoming Marketplace orders yet.","wt236-empty"));else orders.forEach(order=>list.append(renderOrder(order)));say(orders.length+" "+(role==="buyer"?"purchase(s)":"incoming order(s)")+". Order status does not represent payment.","success");}catch(e){say(e.message,"error");}finally{list.removeAttribute("aria-busy");}}
 buyerTab.addEventListener("click",()=>{role="buyer";buyerTab.setAttribute("aria-pressed","true");sellerTab.setAttribute("aria-pressed","false");load();});
 sellerTab.addEventListener("click",()=>{role="seller";buyerTab.setAttribute("aria-pressed","false");sellerTab.setAttribute("aria-pressed","true");load();});
 function bindCards(){if(!results)return;results.querySelectorAll(".wt-marketplace-card").forEach(card=>{if(card.dataset.wt236Bound)return;card.dataset.wt236Bound="1";if(!["fixed","free"].includes(card.dataset.wtPriceType))return;const id=card.dataset.wtListingId;if(!id)return;const button=make("button","Request order","wt236-request");button.type="button";button.addEventListener("click",async()=>{if(!token){say("Please log in before requesting an order.","warning");panel.scrollIntoView({behavior:"smooth",block:"start"});return;}if(!window.confirm("Send an order request to the seller? This does not collect payment."))return;button.disabled=true;try{await api("/api/marketplace/orders",{method:"POST",body:JSON.stringify({listingId:id})});role="buyer";buyerTab.click();say("Order request sent. The seller can now accept or decline it. No payment was collected.","success");panel.scrollIntoView({behavior:"smooth",block:"start"});}catch(e){say(e.message,"error");panel.scrollIntoView({behavior:"smooth",block:"start"});button.disabled=false;}});card.append(button);});}
 if(results){observer=new MutationObserver(bindCards);observer.observe(results,{childList:true,subtree:true});bindCards();}
 window.addEventListener("waltajjii:session",event=>{token=typeof event.detail?.token==="string"?event.detail.token:null;if(token)load();else{list.replaceChildren();say("Log in to manage Marketplace orders.","warning");}});
 window.WaltajjiiMarketplaceOrders={refresh:load};
})();
