(function initWaltajjiiEthiopiaMap(){
  const data=window.WALTAJJII_ETHIOPIA_MAP_DATA;
  const section=document.getElementById("wt-ethiopia-origins");
  if(!data||!section)return;
  const canvas=document.getElementById("wt-ethiopia-map-canvas");
  const search=document.getElementById("wt-ethiopia-map-search");
  const info=document.getElementById("wt-ethiopia-map-info");
  const list=document.getElementById("wt-ethiopia-map-list");
  const filters=[...section.querySelectorAll("[data-map-filter]")];
  const ns="http://www.w3.org/2000/svg";
  let scale=1,tx=0,ty=0,drag=null,selected=null;
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function openMap(){section.hidden=false;section.scrollIntoView({behavior:"smooth",block:"start"});}
  function closeMap(){section.hidden=true;document.getElementById("wt-ethiopia-open")?.focus();window.scrollTo({top:0,behavior:"smooth"});}
  document.querySelectorAll('a[href="#wt-ethiopia-origins"]').forEach(a=>a.addEventListener("click",e=>{e.preventDefault();openMap();history.replaceState(null,"","#wt-ethiopia-origins");}));
  document.getElementById("wt-ethiopia-close")?.addEventListener("click",closeMap);
  if(location.hash==="#wt-ethiopia-origins")openMap();
  function applyTransform(){const g=canvas.querySelector("#wt-ethiopia-map-viewport");if(g)g.setAttribute("transform",`translate(${tx} ${ty}) translate(500 387) scale(${scale}) translate(-500 -387)`);}
  function makeSvg(tag,attrs,parent){const el=document.createElementNS(ns,tag);Object.entries(attrs||{}).forEach(([k,v])=>el.setAttribute(k,String(v)));if(parent)parent.appendChild(el);return el;}
  function selectPlace(p){
    selected=p.id;
    const mapSearchUrl="https://www.openstreetmap.org/search?query="+encodeURIComponent(p.name+", "+p.area);
    info.innerHTML=\`<span class="wt-map-kind">\${esc(p.kind==="coastal"?"Historical coastal reference":p.kind[0].toUpperCase()+p.kind.slice(1))}</span><h3>\${esc(p.name)}</h3><p>\${esc(p.description)}</p><p><strong>Area:</strong> \${esc(p.area)}</p>\${p.id==="assab"?'<p><strong>Present-day status:</strong> Assab is in Eritrea, outside Ethiopia’s current borders. It is shown for historical context, not as an Ethiopian administrative area.</p>':""}<a class="wt-ethiopia-public-link" target="_blank" rel="noopener" href="\${mapSearchUrl}">Find location on OpenStreetMap ↗</a>\`;
    markerEls.forEach(item=>{item.g.classList.toggle("is-active",item.p.id===p.id);const c=item.g.querySelector("circle");if(c)c.setAttribute("r",item.p.id===p.id?9:(item.p.kind==="coastal"?8:6));});
  }
  function selectRegion(r){
    selected="region-"+r.code;
    markerEls.forEach(item=>{item.g.classList.remove("is-active");const c=item.g.querySelector("circle");if(c)c.setAttribute("r",item.p.kind==="coastal"?8:6);});
    canvas.querySelectorAll(".wt-ethiopia-region").forEach(p=>p.classList.toggle("is-selected",p.dataset.code===r.code));
    info.innerHTML=`<span class="wt-map-kind">${r.type==="city"?"City administration":"Regional state"}</span><h3>${esc(r.name)}</h3><p><strong>Administrative capital:</strong> ${esc(r.capital)}</p><p>This selectable boundary is based on the 2025 administrative geometry dataset. Select a marker or search below to explore a city, heritage site or natural destination.</p>`;
  }
  const svg=makeSvg("svg",{viewBox:"0 0 1100 774",role:"img","aria-label":"Interactive schematic map of Ethiopia's fourteen regional states and city administrations, with cities, heritage and nature destinations and Assab shown as a historical coastal reference."},canvas);
  const viewport=makeSvg("g",{"id":"wt-ethiopia-map-viewport"},svg);
  const regionLayer=makeSvg("g",{},viewport);
  data.regions.forEach(r=>{
    const path=makeSvg("path",{d:r.d,class:"wt-ethiopia-region",tabindex:"0",role:"button","aria-label":r.name+" region, capital "+r.capital,"data-code":r.code},regionLayer);
    path.addEventListener("click",()=>selectRegion(r));
    path.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectRegion(r);}});
    const label=makeSvg("text",{x:r.centroid[0],y:r.centroid[1],class:"wt-ethiopia-region-label"},regionLayer);label.textContent=r.code;
  });
  makeSvg("path",{d:"M980 170 Q1010 140 1035 155",class:"wt-ethiopia-assab-link"},viewport);
  const markerLayer=makeSvg("g",{},viewport);
  const markerEls=[];
  function enabled(p){const f=filters.find(x=>x.value===p.kind);return (!f||f.checked)&&(!search.value.trim()||(p.name+" "+p.area+" "+p.description).toLowerCase().includes(search.value.trim().toLowerCase()));}
  data.places.forEach(p=>{
    const g=makeSvg("g",{"data-id":p.id,class:"wt-ethiopia-marker-group"},markerLayer);
    const c=makeSvg("circle",{cx:p.x,cy:p.y,r:p.kind==="coastal"?8:6,class:"wt-ethiopia-marker "+p.kind,tabindex:"0",role:"button","aria-label":p.name},g);c.dataset.id=p.id;
    c.addEventListener("click",()=>selectPlace(p));c.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectPlace(p);}});
    const t=makeSvg("text",{x:p.kind==="coastal"?p.x-10:p.x+9,y:p.y-8,class:"wt-ethiopia-marker-label","text-anchor":p.kind==="coastal"?"end":"start"},g);t.textContent=p.name;
    markerEls.push({p,g});
  });
  function renderList(){
    const visible=data.places.filter(enabled);
    markerEls.forEach(({p,g})=>{g.style.display=enabled(p)?"":"none";});
    list.innerHTML="";
    visible.forEach(p=>{const b=document.createElement("button");b.type="button";b.innerHTML=`<span>${esc(p.name)}</span><small>${esc(p.kind)}</small>`;b.addEventListener("click",()=>{selectPlace(p);openMap();});list.appendChild(b);});
    if(!visible.length)list.innerHTML='<p class="wt-ethiopia-map-empty">No destinations match this search.</p>';
  }
  search.addEventListener("input",renderList);filters.forEach(f=>f.addEventListener("change",renderList));
  document.getElementById("wt-ethiopia-zoom-in")?.addEventListener("click",()=>{scale=Math.min(3,scale*1.25);applyTransform();});
  document.getElementById("wt-ethiopia-zoom-out")?.addEventListener("click",()=>{scale=Math.max(1,scale/1.25);if(scale===1)tx=ty=0;applyTransform();});
  document.getElementById("wt-ethiopia-zoom-reset")?.addEventListener("click",()=>{scale=1;tx=ty=0;applyTransform();});
  canvas.addEventListener("pointerdown",e=>{if(e.target.closest(".wt-ethiopia-marker,.wt-ethiopia-region"))return;drag={x:e.clientX,y:e.clientY,tx,ty};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(!drag)return;const rect=canvas.getBoundingClientRect(),factor=1100/rect.width;tx=drag.tx+(e.clientX-drag.x)*factor;ty=drag.ty+(e.clientY-drag.y)*factor;applyTransform();});
  canvas.addEventListener("pointerup",()=>{drag=null;});canvas.addEventListener("pointercancel",()=>{drag=null;});
  canvas.addEventListener("wheel",e=>{e.preventDefault();scale=Math.max(1,Math.min(3,scale*(e.deltaY<0?1.12:.89)));applyTransform();},{passive:false});
  renderList();
  info.innerHTML='<span class="wt-map-kind">Explore Ethiopia</span><h3>Select a region or destination</h3><p>Choose a regional boundary or a map marker to see its description. Use search and filters to find cities, heritage sites, natural attractions and transport landmarks.</p><p><strong>Historical note:</strong> Assab (Aseb) is labelled outside the present-day Ethiopian boundary, in Eritrea.</p>';
})();