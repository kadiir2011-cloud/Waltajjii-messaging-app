"use strict";
const express = require("express");
const { verifyAccessToken } = require("../security/access-token");
const db = require("../db");
const { listSavedMessages, saveMessage, removeSavedMessage } = require("../services/saved-message-service");
const router = express.Router();

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
  try {
    req.auth = verifyAccessToken(token, process.env.JWT_SECRET, db, { issuer: "waltajjii", audience: "waltajjii-users" });
    return next();
  } catch { return res.status(401).json({ error: "Invalid or expired login token." }); }
}
router.use(authenticate, (req, res, next) => {
  res.set("Cache-Control", "no-store, private");
  res.set("Pragma", "no-cache");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
router.get("/", (req, res) => {
  try { return res.json({ savedMessages: listSavedMessages(db, req.auth.userId) }); }
  catch { return res.status(500).json({ error: "Could not load saved messages." }); }
});
router.post("/:messageId", (req, res) => {
  const id = Number(req.params.messageId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Choose a valid message." });
  try {
    if (!saveMessage(db, req.auth.userId, id)) return res.status(404).json({ error: "Message is not available to save." });
    return res.status(200).json({ saved: true });
  } catch { return res.status(500).json({ error: "Could not save this message." }); }
});
router.delete("/:messageId", (req, res) => {
  const id = Number(req.params.messageId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Choose a valid message." });
  try {
    if (!removeSavedMessage(db, req.auth.userId, id)) return res.status(404).json({ error: "Saved message not found." });
    return res.json({ saved: false });
  } catch { return res.status(500).json({ error: "Could not remove this saved message." }); }
});
module.exports = router;
