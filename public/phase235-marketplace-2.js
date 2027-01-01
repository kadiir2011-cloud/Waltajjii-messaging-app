"use strict";
/* Phase 235 — Marketplace 2.0 progressive enhancement. Existing APIs and moderation remain authoritative. */
(() => {
  const page = document.getElementById("wt-marketplace-page");
  if (!page || page.dataset.phase235 === "ready") return;
  page.dataset.phase235 = "ready";
  const results = page.querySelector("#wt-marketplace-results");
  const form = page.querySelector("#wt-marketplace-seller-form");
  const fileInput = form?.elements.listingMedia;
  const account = () => String(window.WaltajjiiNotificationContext?.currentUsername || window.WaltajjiiCurrentUser?.username || "device").trim().toLowerCase() || "device";
  const key = () => "waltajjii-marketplace-saved:" + account();
  let saved = new Set();
  let savedOnly = false;
  let sortMode = "newest";
  let objectUrls = [];
  const make = (tag, text, cls) => { const el=document.createElement(tag); if(cls)el.className=cls; if(text!==undefined)el.textContent=String(text); return el; };
  const loadSaved = () => { try { const raw=JSON.parse(localStorage.getItem(key())||"[]"); saved=new Set(Array.isArray(raw)?raw.filter(x=>typeof x==="string").slice(-500):[]); } catch { saved=new Set(); } };
  const persistSaved = () => { try { localStorage.setItem(key(),JSON.stringify([...saved].slice(-500))); return true; } catch { return false; } };
  loadSaved();

  const toolbar=make("div",undefined,"wt235-toolbar");
  const toolbarLabel=make("label","Sort listings");
  const sort=document.createElement("select"); sort.id="wt235-sort"; sort.setAttribute("aria-label","Sort listings");
  [["newest","Newest first"],["title","Title A–Z"]].forEach(([v,t])=>{const o=make("option",t);o.value=v;sort.append(o);});
  toolbarLabel.append(sort);
  const savedToggle=make("button","♡ Saved items","wt235-saved-toggle");savedToggle.type="button";savedToggle.setAttribute("aria-pressed","false");
  const savedCount=make("span","0","wt235-saved-count");savedCount.setAttribute("aria-label","Saved item count");savedToggle.append(savedCount);
  const savedHint=make("span","Saved on this device","wt235-local-note");
  toolbar.append(toolbarLabel,savedToggle,savedHint);
  if(results) results.parentNode.insertBefore(toolbar,results);

  const mediaDialog=document.createElement("dialog");mediaDialog.className="wt235-media-dialog";mediaDialog.setAttribute("aria-label","Marketplace media preview");
  const dialogHead=make("div",undefined,"wt235-dialog-head");
  const dialogTitle=make("strong","Listing preview");
  const dialogClose=make("button","Close","wt235-close");dialogClose.type="button";
  dialogHead.append(dialogTitle,dialogClose);
  const dialogBody=make("div",undefined,"wt235-dialog-body");
  mediaDialog.append(dialogHead,dialogBody);document.body.append(mediaDialog);
  const closeDialog=()=>{if(mediaDialog.open)mediaDialog.close();dialogBody.replaceChildren();};
  dialogClose.addEventListener("click",closeDialog);
  mediaDialog.addEventListener("click",e=>{if(e.target===mediaDialog)closeDialog();});
  function openMedia(item){
    dialogTitle.textContent=item.fileName||"Listing preview";dialogBody.replaceChildren();
    if(item.kind==="image"){const img=make("img");img.src=item.previewUrl;img.alt=item.fileName||"Listing image";dialogBody.append(img);}
    else if(item.kind==="video"){const video=make("video");video.src=item.previewUrl;video.controls=true;video.autoplay=false;video.preload="metadata";dialogBody.append(video);}
    else {const note=make("p","Document preview is available in a separate tab.");const link=make("a","Open document");link.href=item.previewUrl;link.target="_blank";link.rel="noopener noreferrer";dialogBody.append(note,link);}
    if(typeof mediaDialog.showModal==="function")mediaDialog.showModal();else mediaDialog.setAttribute("open","");
  }
  function updateCards(){
    if(!results)return;
    const cards=[...results.querySelectorAll(".wt-marketplace-card")];
    cards.forEach(card=>{
      const heading=card.querySelector(".wt-marketplace-card-title");
      if(!heading)return;
      const id=String(card.dataset.wtListingId||heading.dataset.listingId||"");
      if(!id)return;
      let action=card.querySelector(".wt235-save");
      if(!action){action=make("button", "♡ Save","wt235-save");action.type="button";action.addEventListener("click",()=>{if(saved.has(id))saved.delete(id);else saved.add(id);persistSaved();updateCards();});heading.insertAdjacentElement("afterend",action);}
      const active=saved.has(id);action.textContent=active?"♥ Saved":"♡ Save";action.setAttribute("aria-pressed",String(active));action.setAttribute("aria-label",(active?"Remove saved listing ":"Save listing ")+heading.textContent);
      const media=card.querySelectorAll(".wt-marketplace-media-image,.wt-marketplace-media-video");
      media.forEach(node=>{if(node.dataset.wt235Bound)return;node.dataset.wt235Bound="1";node.tabIndex=0;node.setAttribute("role","button");node.setAttribute("aria-label","Preview "+(node.alt||node.getAttribute("aria-label")||"listing media"));const activate=()=>{const src=node.currentSrc||node.src;openMedia({kind:node.tagName==="VIDEO"?"video":"image",previewUrl:src,fileName:node.alt||node.getAttribute("aria-label")||"Listing media"});};node.addEventListener("click",activate);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();activate();}});});
      card.querySelectorAll(".wt-marketplace-media-document").forEach(link=>{if(link.dataset.wt235Bound)return;link.dataset.wt235Bound="1";link.addEventListener("click",e=>{e.preventDefault();openMedia({kind:"document",previewUrl:link.href,fileName:link.textContent.replace(/^📄\s*/,"")});});});
      card.hidden=savedOnly&&!saved.has(id);
    });
    if(sortMode==="title"){cards.sort((a,b)=>a.querySelector(".wt-marketplace-card-title")?.textContent.localeCompare(b.querySelector(".wt-marketplace-card-title")?.textContent||"")||0);cards.forEach((card,index)=>{if(results.children[index]!==card)results.insertBefore(card,results.children[index]||null);});}
    savedCount.textContent=String(saved.size);
    savedToggle.textContent=savedOnly?"♥ Saved items":"♡ Saved items";savedToggle.append(savedCount);savedToggle.setAttribute("aria-pressed",String(savedOnly));
    if(savedOnly&&!cards.some(card=>!card.hidden)){const empty=results.querySelector(".wt235-saved-empty")||make("p","No saved listings on this device yet.","wt235-saved-empty");empty.className="wt235-saved-empty";if(!empty.isConnected)results.append(empty);}else results.querySelector(".wt235-saved-empty")?.remove();
  }
  sort.addEventListener("change",()=>{sortMode=sort.value;updateCards();});
  savedToggle.addEventListener("click",()=>{savedOnly=!savedOnly;updateCards();});
  if(results){new MutationObserver(()=>updateCards()).observe(results,{childList:true,subtree:true});updateCards();}

  const preview=make("section",undefined,"wt235-upload-preview");preview.setAttribute("aria-label","Selected attachment previews");
  const previewHeading=make("strong","Selected files — preview before upload");
  const previewList=make("div",undefined,"wt235-upload-grid");
  const previewStatus=make("p","Choose up to 5 files, 10 MB each, 30 MB total.","wt235-upload-status");
  const clear=make("button","Remove all selected files","wt235-clear-files");clear.type="button";
  preview.append(previewHeading,previewStatus,previewList,clear);
  if(fileInput)fileInput.insertAdjacentElement("afterend",preview);
  const revoke=()=>{objectUrls.forEach(url=>URL.revokeObjectURL(url));objectUrls=[];};
  function renderFiles(){
    revoke();previewList.replaceChildren();
    const files=Array.from(fileInput?.files||[]);
    const total=files.reduce((sum,file)=>sum+file.size,0);
    const invalid=files.length>5||files.some(file=>file.size>10*1024*1024)||total>30*1024*1024;
    previewStatus.textContent=files.length?files.length+" file(s) · "+(total/1024/1024).toFixed(2)+" MB total"+(invalid?" — exceeds upload limits. Remove files before saving.":""):"Choose up to 5 files, 10 MB each, 30 MB total.";
    previewStatus.dataset.kind=invalid?"error":"info";
    clear.hidden=!files.length;
    files.forEach(file=>{
      const row=make("article",undefined,"wt235-upload-item");
      if(file.type.startsWith("image/")){const url=URL.createObjectURL(file);objectUrls.push(url);const img=make("img");img.src=url;img.alt=file.name;row.append(img);}
      else if(file.type.startsWith("video/")){const url=URL.createObjectURL(file);objectUrls.push(url);const video=make("video");video.src=url;video.muted=true;video.preload="metadata";video.setAttribute("aria-label","Preview "+file.name);row.append(video);}
      else row.append(make("span","📄","wt235-file-icon"));
      row.append(make("span",file.name,"wt235-file-name"),make("small",(file.size/1024/1024).toFixed(2)+" MB"));
      previewList.append(row);
    });
    if(fileInput)fileInput.setCustomValidity(invalid?"Choose no more than 5 files, 10 MB each and 30 MB total.":"");
  }
  fileInput?.addEventListener("change",renderFiles);
  clear.addEventListener("click",()=>{if(fileInput)fileInput.value="";renderFiles();});
  form?.addEventListener("submit",event=>{const files=Array.from(fileInput?.files||[]);const total=files.reduce((sum,file)=>sum+file.size,0);if(files.length>5||files.some(file=>file.size>10*1024*1024)||total>30*1024*1024){event.preventDefault();event.stopImmediatePropagation();previewStatus.textContent="Upload stopped: choose up to 5 files, each no larger than 10 MB, and 30 MB total.";previewStatus.dataset.kind="error";fileInput?.focus();}},true);
  window.addEventListener("waltajjii:session",()=>{loadSaved();updateCards();});
  window.addEventListener("beforeunload",revoke);
  window.WaltajjiiMarketplaceV2={getSaved:()=>[...saved],refresh:updateCards};
})();
