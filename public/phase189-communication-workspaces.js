"use strict";

(() => {
  function initCommunicationWorkspaces() {
    const section = document.getElementById("wt-communication-section");
    const callPanel = document.getElementById("call-panel");
    const messageForm = document.getElementById("message-form");
    const messages = document.getElementById("messages");
    if (!section || !callPanel || !messageForm || !messages || section.dataset.phase189Ready) return;
    section.dataset.phase189Ready = "true";

    const style = document.createElement("style");
    style.id = "wt-phase189-communication-style";
    style.textContent = `
      #wt-communication-section .wt-communication-tabs { display:flex; flex-wrap:wrap; gap:8px; margin:14px 0; }
      #wt-communication-section .wt-communication-tabs a { display:inline-flex; align-items:center; gap:7px; padding:9px 14px; border:1px solid var(--wt-border,#d5dee5); border-radius:10px; color:inherit; text-decoration:none; font-weight:700; background:var(--wt-surface,#fff); }
      #wt-communication-section .wt-communication-tabs a[aria-current="page"] { background:var(--wt-accent,#176b5b); color:#fff; border-color:transparent; }
      #wt-communication-section .wt-communication-view[hidden] { display:none !important; }
      #wt-communication-section .wt-communication-view { min-width:0; }
      #wt-communication-voice .wt-voice-tools { display:flex; align-items:center; flex-wrap:wrap; gap:10px; padding:12px; margin:10px 0; border:1px solid var(--wt-border,#d5dee5); border-radius:12px; }
      #wt-communication-voice #record-voice-button { min-height:44px; }
      #wt-communication-voice #voice-recording-preview { flex-basis:100%; }
      #wt-voice-message-list .message { margin-bottom:10px; }
    `;
    document.head.append(style);

    const tabs = document.createElement("nav");
    tabs.className = "wt-communication-tabs";
    tabs.setAttribute("aria-label", "Communication workspaces");
    tabs.innerHTML = `
      <a href="#wt-communication-messages" data-communication-view="messages">▣ Messages</a>
      <a href="#wt-communication-calls" data-communication-view="calls">☎ Calls</a>
      <a href="#wt-communication-voice" data-communication-view="voice">♩ Voice Messages</a>`;

    const messagesView = document.createElement("section");
    messagesView.id = "wt-communication-messages";
    messagesView.className = "wt-communication-view";
    messagesView.setAttribute("aria-label", "Messages workspace");

    const callsView = document.createElement("section");
    callsView.id = "wt-communication-calls";
    callsView.className = "wt-communication-view";
    callsView.setAttribute("aria-label", "Calls workspace");

    const voiceView = document.createElement("section");
    voiceView.id = "wt-communication-voice";
    voiceView.className = "wt-communication-view";
    voiceView.setAttribute("aria-label", "Voice messages workspace");
    voiceView.innerHTML = `
      <h3>Voice Messages</h3>
      <p class="profile-help">Record and send a voice message to the selected recipient, or listen to voice messages received in this conversation. Your microphone is used only when you start recording.</p>
      <div id="wt-voice-message-list" aria-live="polite"><p class="profile-help">Voice messages from the selected conversation will appear here.</p></div>`;

    const anchor = callPanel;
    const trailing = [];
    let node = anchor;
    while (node && node !== section) {
      const next = node.nextSibling;
      if (node.nodeType === Node.ELEMENT_NODE && node.id === "wt-group-call-panel") {
        node = next;
        continue;
      }
      trailing.push(node);
      node = next;
    }
    anchor.before(tabs);
    tabs.after(messagesView, callsView, voiceView);
    for (const item of trailing) messagesView.appendChild(item);
    callsView.appendChild(callPanel);

    const recordButton = document.getElementById("record-voice-button");
    const recordStatus = document.getElementById("voice-recording-status");
    const recordPreview = document.getElementById("voice-recording-preview");
    const audioTools = document.getElementById("wt-audio-ai");
    const voiceControls = document.createElement("div");
    voiceControls.className = "wt-voice-tools";
    if (recordButton) voiceControls.appendChild(recordButton);
    if (recordStatus) voiceControls.appendChild(recordStatus);
    if (recordPreview) voiceControls.appendChild(recordPreview);
    voiceView.insertBefore(voiceControls, document.getElementById("wt-voice-message-list"));
    if (audioTools) voiceView.appendChild(audioTools);

    function collectVoiceMessages() {
      const list = document.getElementById("wt-voice-message-list");
      if (!list || !messages) return;
      messages.querySelectorAll(".voice-player").forEach(player => {
        const message = player.closest(".message");
        if (message && !message.dataset.wtVoiceMoved) {
          message.dataset.wtVoiceMoved = "true";
          list.appendChild(message);
        }
      });
      const hasMessages = list.querySelector(".message");
      const empty = list.querySelector(":scope > p");
      if (empty) empty.hidden = Boolean(hasMessages);
    }
    const observer = new MutationObserver(collectVoiceMessages);
    observer.observe(messages, { childList: true, subtree: true });
    collectVoiceMessages();

    function resetVoiceMessages() {
      const list = document.getElementById("wt-voice-message-list");
      if (list) list.innerHTML = '<p class="profile-help">Voice messages from the selected conversation will appear here.</p>';
    }
    document.getElementById("recipient")?.addEventListener("change", resetVoiceMessages);
    document.getElementById("load-button")?.addEventListener("click", resetVoiceMessages);

    function activate(view) {
      const panes = { messages: messagesView, calls: callsView, voice: voiceView };
      const selected = panes[view] ? view : "messages";
      Object.entries(panes).forEach(([key, pane]) => { pane.hidden = key !== selected; });
      tabs.querySelectorAll("a").forEach(link => {
        if (link.dataset.communicationView === selected) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }

    document.addEventListener("click", event => {
      const link = event.target.closest("a[data-communication-view]");
      if (!link || !section.contains(link)) return;
      activate(link.dataset.communicationView);
    });
    activate("messages");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCommunicationWorkspaces, { once: true });
  } else {
    initCommunicationWorkspaces();
  }
})();
