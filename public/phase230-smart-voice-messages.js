/* Phase 230: accessible, adaptive voice-message playback enhancements.
 * All media remains behind the existing authenticated loader and private endpoint.
 */
"use strict";
(() => {
  const SPEED_KEY = "waltajjii-phase230-voice-speed";
  const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
  const safeGetSpeed = () => {
    try {
      const value = Number(localStorage.getItem(SPEED_KEY));
      return SPEEDS.includes(value) ? value : 1;
    } catch { return 1; }
  };
  const safeSaveSpeed = value => {
    try { localStorage.setItem(SPEED_KEY, String(value)); }
    catch { /* Playback remains available when storage is disabled. */ }
  };
  const formatTime = value => {
    if (!Number.isFinite(value) || value < 0) return "--:--";
    const seconds = Math.floor(value);
    return String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  };
  const enhance = root => {
    const players = [];
    if (root instanceof Element && root.matches(".voice-player")) players.push(root);
    if (root.querySelectorAll) players.push(...root.querySelectorAll(".voice-player"));
    for (const player of players) {
      if (player.dataset.phase230Ready === "true") continue;
      const audio = player.querySelector("audio");
      const waveform = player.querySelector(".voice-waveform");
      const speed = player.querySelector("select[aria-label='Voice playback speed']");
      if (!audio || !waveform || !speed) continue;
      player.dataset.phase230Ready = "true";
      const bars = Array.from(waveform.querySelectorAll("span"));
      if (!bars.length) continue;
      for (const rate of SPEEDS) {
        const value = String(rate);
        if (![...speed.options].some(option => option.value === value)) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = rate + "×";
          speed.appendChild(option);
        }
      }
      const currentSpeed = safeGetSpeed();
      speed.value = String(currentSpeed);
      audio.playbackRate = currentSpeed;
      const timeline = document.createElement("div");
      timeline.className = "wt-phase230-timeline";
      timeline.setAttribute("role", "group");
      timeline.setAttribute("aria-label", "Voice message playback position");
      const elapsed = document.createElement("time");
      elapsed.className = "wt-phase230-elapsed";
      elapsed.textContent = "00:00";
      const duration = document.createElement("time");
      duration.className = "wt-phase230-duration";
      duration.textContent = "--:--";
      timeline.append(elapsed, duration);
      waveform.setAttribute("role", "slider");
      waveform.setAttribute("tabindex", "0");
      waveform.setAttribute("aria-label", "Seek within voice message");
      waveform.setAttribute("aria-valuemin", "0");
      waveform.setAttribute("aria-valuemax", "0");
      waveform.setAttribute("aria-valuenow", "0");
      waveform.setAttribute("aria-valuetext", "00:00 of unknown duration");
      waveform.title = "Use arrow keys or select a position to seek";
      const update = () => {
        const total = Number.isFinite(audio.duration) ? audio.duration : 0;
        const now = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
        const ratio = total > 0 ? Math.min(1, Math.max(0, now / total)) : 0;
        const active = Math.round(ratio * bars.length);
        bars.forEach((bar, index) => bar.classList.toggle("is-played", index < active));
        elapsed.textContent = formatTime(now);
        duration.textContent = formatTime(total);
        waveform.setAttribute("aria-valuemax", String(Math.floor(total)));
        waveform.setAttribute("aria-valuenow", String(Math.floor(now)));
        waveform.setAttribute("aria-valuetext", formatTime(now) + " of " + formatTime(total));
      };
      const seek = ratio => {
        if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
        audio.currentTime = Math.max(0, Math.min(1, ratio)) * audio.duration;
        update();
      };
      waveform.addEventListener("click", event => {
        const rect = waveform.getBoundingClientRect();
        if (rect.width > 0) seek((event.clientX - rect.left) / rect.width);
      });
      waveform.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const durationValue = Number.isFinite(audio.duration) ? audio.duration : 0;
        if (!durationValue) return;
        if (event.key === "Home") audio.currentTime = 0;
        else if (event.key === "End") audio.currentTime = durationValue;
        else audio.currentTime = Math.max(0, Math.min(durationValue, audio.currentTime + (event.key === "ArrowRight" ? 5 : -5)));
        update();
      });
      audio.addEventListener("timeupdate", update);
      audio.addEventListener("loadedmetadata", update);
      audio.addEventListener("durationchange", update);
      audio.addEventListener("seeked", update);
      audio.addEventListener("ended", update);
      speed.addEventListener("change", () => {
        const next = SPEEDS.includes(Number(speed.value)) ? Number(speed.value) : 1;
        audio.playbackRate = next;
        safeSaveSpeed(next);
      });
      player.appendChild(timeline);
      update();
    }
  };
  const init = () => {
    enhance(document);
    if (typeof MutationObserver === "function") {
      new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === 1) enhance(node);
      }))).observe(document.documentElement, { childList: true, subtree: true });
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
