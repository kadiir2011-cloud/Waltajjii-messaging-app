(function initWaltajjiiPhase117LiveActivity() {
  if (typeof registerMessagingSocketHandlers !== "function") return;

  const DIRECT_TYPING_TTL_MS = 6500;
  const directTypingTimers = new Map();

  function clearDirectTyping(userId) {
    const key = String(userId);
    const timer = directTypingTimers.get(key);
    if (timer) clearTimeout(timer);
    directTypingTimers.delete(key);
  }

  function clearAllDirectTyping() {
    for (const timer of directTypingTimers.values()) clearTimeout(timer);
    directTypingTimers.clear();
    if (typeof typingLine !== "undefined" && typingLine) typingLine.textContent = "";
  }

  const originalRegisterMessagingSocketHandlers = registerMessagingSocketHandlers;
  registerMessagingSocketHandlers = function(socket) {
    originalRegisterMessagingSocketHandlers(socket);
    if (!socket) return;

    socket.on("typing:update", data => {
      if (!data || data.userId == null) return;
      const key = String(data.userId);
      clearDirectTyping(key);
      if (!data.isTyping) return;

      const timer = setTimeout(() => {
        directTypingTimers.delete(key);
        if (typeof recipient === "undefined" || !recipient?.value ||
            typeof userIdsByUsername === "undefined") return;
        const selectedUserId = userIdsByUsername.get(recipient.value);
        if (String(selectedUserId) !== key) return;
        if (typeof typingLine !== "undefined" && typingLine) typingLine.textContent = "";
      }, DIRECT_TYPING_TTL_MS);
      directTypingTimers.set(key, timer);
    });

    socket.on("disconnect", clearAllDirectTyping);
    socket.on("connect", clearAllDirectTyping);
  };
})();