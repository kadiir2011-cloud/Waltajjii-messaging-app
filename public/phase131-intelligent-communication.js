"use strict";
(function initPhase131ConversationSummary() {
  const button = document.getElementById("wt-ai-summarize-visible");
  const messages = document.getElementById("messages");
  if (!button || !messages) return;

  button.addEventListener("click", () => {
    const lines = Array.from(messages.querySelectorAll(".message"))
      .map(node => (node.textContent || "").trim())
      .filter(Boolean);
    if (!lines.length) {
      const status = document.getElementById("wt-ai-status");
      if (status) status.textContent = "Open a conversation with messages before preparing a summary.";
      return;
    }
    const context = lines.join("\n").slice(0, 8000);
    document.dispatchEvent(new CustomEvent("waltajjii:ai-context", { detail: { context } }));
  });
})();
