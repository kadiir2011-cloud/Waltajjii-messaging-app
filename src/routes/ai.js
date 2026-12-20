"use strict";

const express = require("express");
const rateLimit = require("express-rate-limit");
const { verifyAccessToken } = require("../security/access-token");
const db = require("../db");
const { validateAssistRequest, buildAssistPrompt, extractOutputText } = require("../services/ai-assistant-service");

const router = express.Router();
const assistRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many AI requests. Please wait a minute and try again." }
});

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, {
      issuer: "waltajjii",
      audience: "waltajjii-users"
    });
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired login token." });
  }
}

router.post("/assist", authenticate, assistRateLimit, async (req, res) => {
  const validated = validateAssistRequest(req.body);
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({ error: "Waltajjii AI is not configured. You can continue using messaging and translation without it." });
  }

  res.set("Cache-Control", "no-store");
  try {
    const prompt = buildAssistPrompt(validated.value);
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: process.env.OPENAI_AI_MODEL || process.env.OPENAI_TRANSLATION_MODEL || "gpt-4o-mini",
        instructions: prompt.instructions,
        input: prompt.input,
        max_output_tokens: 1200
      })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Waltajjii AI provider returned HTTP " + response.status);
      return res.status(502).json({ error: "Waltajjii AI could not complete this request. Please try again." });
    }
    const result = extractOutputText(payload);
    if (!result) return res.status(502).json({ error: "Waltajjii AI returned no usable text. Please try again." });
    return res.json({ result });
  } catch (error) {
    console.error("Waltajjii AI request failed:", error.name || "Error");
    return res.status(504).json({ error: "Waltajjii AI timed out or is temporarily unavailable." });
  }
});

module.exports = router;
