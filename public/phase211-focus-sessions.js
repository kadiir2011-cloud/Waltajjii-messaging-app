/* Phase 211: private focus sessions timer. */
"use strict";
(() => {
  const KEY="waltajjii-phase211-focus-sessions";
  const MODES={focus:{label:"Focus",minutes:25},short:{label:"Short break",minutes:5},long:{label:"Long break",minutes:15}};
  const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"{}");return {completed:Number.isInteger(x.completed)&&x.completed>=0?Math.min(x.completed,99999):0};}catch{return {completed:0};}};
  const init=()=>{
    if(document.documentElement.dataset.phase211Ready==="true")return;
    const actions=document.querySelector(".wt-dashboard-topbar-actions");if(!actions)return;
    document.documentElement.dataset.phase211Ready="true";
    let mode="focus",remaining=MODES.focus.minutes*60,running=false,handle=null,completed=read().completed;
    const trigger=document.createElement("button");trigger.type="button";trigger.className="wt-phase211-trigger";trigger.textContent="Focus";trigger.setAttribute("aria-haspopup","dialog");trigger.setAttribute("aria-label","Open focus session timer");actions.append(trigger);
    const dialog=document.createElement("dialog");dialog.className="wt-phase211-dialog";dialog.setAttribute("aria-labelledby","wt-phase211-title");
    dialog.innerHTML=`<header><div><p class="wt-phase211-eyebrow">PERSONAL PRODUCTIVITY</p><h2 id="wt-phase211-title">Focus sessions</h2><p>Make space for focused work and restorative breaks.</p></div><button type="button" class="wt-phase211-close" aria-label="Close focus timer">×</button></header><section><div class="wt-phase211-modes"><button type="button" data-mode="focus" aria-pressed="true">Focus · 25 min</button><button type="button" data-mode="short" aria-pressed="false">Short break · 5 min</button><button type="button" data-mode="long" aria-pressed="false">Long break · 15 min</button></div><div class="wt-phase211-clock" role="timer" aria-live="off">25:00</div><p class="wt-phase211-current" aria-live="polite">Ready for a focus session.</p><div class="wt-phase211-controls"><button type="button" class="wt-phase211-start">Start</button><button type="button" class="wt-phase211-reset">Reset</button></div><p class="wt-phase211-count">Completed focus sessions on this device: <strong>0</strong></p><p class="wt-phase211-privacy">Timer and session count stay in this browser. No personal data is uploaded.</p></section><footer><button type="button" class="wt-phase211-done">Done</button></footer>`;
    document.body.append(dialog);
    const $=s=>dialog.querySelector(s),clock=$(".wt-phase211-clock"),current=$(".wt-phase211-current");
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({completed}));}catch{}};
    const paint=()=>{clock.textContent=String(Math.floor(remaining/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");$(".wt-phase211-start").textContent=running?"Pause":"Start";$(".wt-phase211-count strong").textContent=String(completed);dialog.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));};
    const stop=()=>{running=false;if(handle!==null)clearInterval(handle);handle=null;paint();};
    const reset=()=>{stop();remaining=MODES[mode].minutes*60;current.textContent="Timer reset.";paint();};
    const tick=()=>{if(remaining>0){remaining--;paint();return;}stop();if(mode==="focus"){completed=Math.min(99999,completed+1);save();current.textContent="Focus session complete. Take a restorative break."; }else current.textContent="Break complete. Return when you are ready.";paint();};
    const start=()=>{if(running){stop();current.textContent="Session paused.";return;}if(remaining<=0)remaining=MODES[mode].minutes*60;running=true;current.textContent=MODES[mode].label+" session in progress.";paint();handle=setInterval(tick,1000);};
    trigger.addEventListener("click",()=>{paint();dialog.showModal();});
    dialog.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{stop();mode=b.dataset.mode;remaining=MODES[mode].minutes*60;current.textContent=MODES[mode].label+" selected.";paint();}));
    $(".wt-phase211-start").addEventListener("click",start);$(".wt-phase211-reset").addEventListener("click",reset);
    const close=()=>{stop();dialog.close();};$(".wt-phase211-close").addEventListener("click",close);$(".wt-phase211-done").addEventListener("click",close);
    dialog.addEventListener("click",e=>{if(e.target===dialog)close();});dialog.addEventListener("close",stop);paint();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
