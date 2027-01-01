"use strict";

(function initWaltajjiiLanguageBridgePage() {
  const page = document.getElementById("wt-language-bridge-page");
  if (!page || page.dataset.initialized === "true") return;
  page.dataset.initialized = "true";

  const source = page.querySelector("#wt-language-bridge-page-source");
  const from = page.querySelector("#wt-language-bridge-page-from");
  const to = page.querySelector("#wt-language-bridge-page-to");
  const translateButton = page.querySelector("#wt-language-bridge-page-translate");
  const swapButton = page.querySelector("#wt-language-bridge-page-swap");
  const clearButton = page.querySelector("#wt-language-bridge-page-clear");
  const copyButton = page.querySelector("#wt-language-bridge-page-copy");
  const result = page.querySelector("#wt-language-bridge-page-result");
  const resultWrap = page.querySelector("#wt-language-bridge-page-result-wrap");
  const status = page.querySelector("#wt-language-bridge-page-status");
  const count = page.querySelector("#wt-language-bridge-page-count");
  const existingFrom = document.getElementById("wt-translation-from");
  const existingTo = document.getElementById("wt-translation-to");

  if (!source || !from || !to || !translateButton || !result) return;
  if (existingFrom && existingTo) {
    from.replaceChildren(...Array.from(existingFrom.children, node => node.cloneNode(true)));
    to.replaceChildren(...Array.from(existingTo.children, node => node.cloneNode(true)));
  }

  const savedTarget = (() => {
    try { return localStorage.getItem("waltajjii-translation-language") || ""; }
    catch { return ""; }
  })();
  if (savedTarget && Array.from(to.options).some(option => option.value === savedTarget)) to.value = savedTarget;
  else if (existingTo?.value) to.value = existingTo.value;

  function updateCount() {
    count.textContent = source.value.length.toLocaleString() + " / 4,000 characters";
  }
  function updateDirection() {
    const rtl = to.value === "Arabic" || to.value === "Hebrew" || to.value === "Persian (Farsi)" ||
      to.value === "Urdu" || to.value === "Pashto" || to.value === "Dari";
    result.dir = rtl ? "rtl" : "auto";
    result.lang = to.value;
    source.dir = from.value === "Arabic" || from.value === "Hebrew" || from.value === "Persian (Farsi)" ||
      from.value === "Urdu" || from.value === "Pashto" || from.value === "Dari" ? "rtl" : "auto";
  }
  source.addEventListener("input", updateCount);
  from.addEventListener("change", updateDirection);
  to.addEventListener("change", () => {
    updateDirection();
    try { localStorage.setItem("waltajjii-translation-language", to.value); } catch {}
  });
  updateCount();
  updateDirection();

  swapButton?.addEventListener("click", () => {
    if (from.value === "Auto-detect") {
      status.textContent = "Choose a source language before swapping.";
      return;
    }
    const previousFrom = from.value;
    from.value = to.value;
    to.value = previousFrom;
    updateDirection();
    try { localStorage.setItem("waltajjii-translation-language", to.value); } catch {}
    status.textContent = "Languages swapped.";
  });

  clearButton?.addEventListener("click", () => {
    source.value = "";
    result.value = "";
    resultWrap.hidden = true;
    status.textContent = "Ready for your next translation.";
    updateCount();
    source.focus();
  });

  translateButton.addEventListener("click", async () => {
    const textToTranslate = source.value.trim();
    if (!textToTranslate) {
      status.textContent = "Enter a word or text to translate.";
      source.focus();
      return;
    }
    if (textToTranslate.length > 4000) {
      status.textContent = "Please keep the text within 4,000 characters.";
      return;
    }
    if (!to.value || from.value === to.value) {
      status.textContent = "Choose different source and target languages.";
      return;
    }
    const api = window.WaltajjiiApi;
    if (typeof api !== "function") {
      status.textContent = "Please sign in again to use the AI Language Bridge.";
      return;
    }

    translateButton.disabled = true;
    resultWrap.hidden = true;
    status.textContent = "Translating securely…";
    try {
      const data = await api("/api/translation/translate", {
        method: "POST",
        body: JSON.stringify({
          text: textToTranslate,
          sourceLanguage: from.value,
          targetLanguage: to.value
        })
      });
      if (!data.translation) throw new Error("The translation service returned an empty result.");
      result.value = data.translation;
      updateDirection();
      resultWrap.hidden = false;
      status.textContent = "Translation ready. Review the result; AI translations may need human review.";
    } catch (error) {
      status.textContent = error.message || "Translation is temporarily unavailable. Please try again.";
    } finally {
      translateButton.disabled = false;
    }
  });

  copyButton?.addEventListener("click", async () => {
    if (!result.value.trim()) return;
    try {
      await navigator.clipboard.writeText(result.value);
      status.textContent = "Translation copied.";
    } catch {
      result.focus();
      result.select();
      status.textContent = "Select the translation and copy it.";
    }
  });
})();
