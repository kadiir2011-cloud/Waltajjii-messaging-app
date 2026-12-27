"use strict";

const express = require("express");
const jwt = require("jsonwebtoken");

function createPostgresSavedMessagesRouter({ savedMessageService, jwtSecret, jwtImplementation = jwt } = {}) {
  if (!savedMessageService || !["listSavedMessages", "saveMessage", "removeSavedMessage"].every(
    name => typeof savedMessageService[name] === "function"
  )) throw new TypeError("A complete PostgreSQL saved-message service is required.");
  if (typeof jwtSecret !== "string" || jwtSecret.length < 32) {
    throw new TypeError("A JWT secret of at least 32 characters is required.");
  }
  if (!jwtImplementation || typeof jwtImplementation.verify !== "function") {
    throw new TypeError("A JWT verifier is required.");
  }

  const router = express.Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store, private");
    res.set("Pragma", "no-cache");
    res.set("X-Content-Type-Options", "nosniff");
    const [scheme, token] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = jwtImplementation.verify(token, jwtSecret, {
        issuer: "waltajjii", audience: "waltajjii-users"
      });
      if (!req.auth?.userId) return res.status(401).json({ error: "Invalid or expired login token." });
      return next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired login token." });
    }
  });

  const validId = value => /^[1-9][0-9]*$/.test(String(value ?? ""));
  const handle = fn => async (req, res) => {
    try { return await fn(req, res); }
    catch (error) {
      if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 600) {
        return res.status(error.status).json({ error: error.message });
      }
      console.error("PostgreSQL saved-message request failed:", error?.message || "Unknown error");
      return res.status(500).json({ error: "Could not complete the saved-message request." });
    }
  };

  router.get("/", handle(async (req, res) => {
    return res.json({ savedMessages: await savedMessageService.listSavedMessages(req.auth.userId) });
  }));
  router.post("/:messageId", handle(async (req, res) => {
    if (!validId(req.params.messageId)) return res.status(400).json({ error: "Choose a valid message." });
    if (!await savedMessageService.saveMessage(req.auth.userId, req.params.messageId)) {
      return res.status(404).json({ error: "Message is not available to save." });
    }
    return res.json({ saved: true });
  }));
  router.delete("/:messageId", handle(async (req, res) => {
    if (!validId(req.params.messageId)) return res.status(400).json({ error: "Choose a valid message." });
    if (!await savedMessageService.removeSavedMessage(req.auth.userId, req.params.messageId)) {
      return res.status(404).json({ error: "Saved message not found." });
    }
    return res.json({ saved: false });
  }));

  return router;
}

module.exports = { createPostgresSavedMessagesRouter };
