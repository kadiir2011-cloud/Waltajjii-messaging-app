(function initWaltajjiiGroupNotificationControls() {
  "use strict";
  const DURATIONS = [3600000, 28800000, 86400000, 0];
  function sync() {
    const select=document.getElementById("group-select"), button=document.getElementById("wt-mute-group-conversation"), duration=document.getElementById("wt-mute-group-duration"), status=document.getElementById("wt-mute-group-status"), api=window.WaltajjiiSmartNotifications;
    if(!select||!button||!api)return;
    const id=String(window.WaltajjiiNotificationContext?.activeGroupId??""), selected=Boolean(id&&select.value===id);
    button.disabled=!selected;
    const muted=selected&&api.isCurrentGroupMuted();
    button.textContent=muted?"Unmute selected group":"Mute selected group"; button.setAttribute("aria-pressed",muted?"true":"false");
    const expiry=muted?api.currentGroupMuteExpiry():null;
    if(status)status.textContent=muted?(expiry?"Group alerts are muted until "+new Date(expiry).toLocaleString()+" on this browser.":"Group alerts are muted until you unmute them."):"";
    if(duration)duration.disabled=!selected||muted;
  }
  function render() {
    const list=document.getElementById("wt-muted-groups-list"), clear=document.getElementById("wt-unmute-all-groups"), api=window.WaltajjiiSmartNotifications;
    if(!list||!api)return;
    const entries=api.listMutedGroups(); list.replaceChildren(); if(clear)clear.disabled=!entries.length;
    if(!entries.length){const p=document.createElement("p");p.className="profile-help";p.textContent="No muted groups.";list.appendChild(p);return;}
    for(const entry of entries){
      const row=document.createElement("div");row.className="row wt-muted-group-row";row.setAttribute("role","listitem");row.style.cssText="justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--wt-line,#e2e8f0)";
      const detail=document.createElement("div"),name=document.createElement("strong"),expiry=document.createElement("p"),select=document.getElementById("group-select");
      const option=select&&Array.from(select.options).find(item=>item.value===entry.groupId);
      name.textContent=option?option.textContent:"Group "+entry.groupId;expiry.className="profile-help";expiry.textContent=entry.expiresAt===null?"Muted until manually unmuted":"Muted until "+new Date(entry.expiresAt).toLocaleString();detail.append(name,expiry);
      const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent="Unmute";button.setAttribute("aria-label","Unmute group "+entry.groupId);
      button.addEventListener("click",()=>{const changed=api.unmuteGroup(entry.groupId),status=document.getElementById("wt-muted-groups-status");if(status)status.textContent=changed?"Group alerts restored.":"That group mute was already cleared.";render();sync();});
      row.append(detail,button);list.appendChild(row);
    }
  }
  function bind(){
    const button=document.getElementById("wt-mute-group-conversation"),duration=document.getElementById("wt-mute-group-duration"),select=document.getElementById("group-select");
    button?.addEventListener("click",()=>{const api=window.WaltajjiiSmartNotifications;if(!api)return;const muted=api.isCurrentGroupMuted()?api.toggleCurrentGroupMute():api.muteCurrentGroupFor(DURATIONS.includes(Number(duration?.value))?Number(duration.value):0);const status=document.getElementById("wt-mute-group-status");if(status)status.textContent=muted?"Alerts for this group are muted on this browser. Messages and unread counts are unchanged.":"Alerts for this group are enabled on this browser.";sync();render();});
    select?.addEventListener("change",()=>{window.setTimeout(sync,0);render();});
    document.getElementById("load-group-button")?.addEventListener("click",()=>window.setTimeout(sync,0));
    document.getElementById("wt-unmute-all-groups")?.addEventListener("click",()=>{const count=window.WaltajjiiSmartNotifications?.clearMutedGroups()||0,status=document.getElementById("wt-muted-groups-status");if(status)status.textContent=count?"Alerts restored for "+count+" group(s).":"There were no muted groups.";render();sync();});
    document.addEventListener("wt:notification-mutes-changed",()=>{render();sync();});
    window.addEventListener("storage",event=>{const user=String(window.WaltajjiiNotificationContext?.currentUsername||"device").toLowerCase();if(event.key==="waltajjii-smart-notifications:"+user){render();sync();}});
    window.addEventListener("focus",()=>{render();sync();});document.addEventListener("visibilitychange",()=>{if(!document.hidden){render();sync();}});
    render();sync();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bind,{once:true});else bind();
})();
