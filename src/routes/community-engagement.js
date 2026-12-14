"use strict";

const express = require("express");
const { verifyAccessToken } = require("../security/access-token");

function createCommunityEngagementRouter({ db, jwtSecret, jwtImplementation = jwt } = {}) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("A SQLite database is required.");
  const router = express.Router();
  const fail = (status, message) => Object.assign(new Error(message), { status });
  router.use((req, res, next) => {
    if (typeof jwtSecret !== "string" || jwtSecret.length < 32) return res.status(503).json({ error: "Community engagement authentication is not configured." });
    const [scheme, token] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = verifyAccessToken(token, jwtSecret, db, {
        issuer: "waltajjii",
        audience: "waltajjii-users"
      });
      if (!req.auth?.userId) return res.status(401).json({ error: "Invalid or expired login token." });
      next();
    } catch { return res.status(401).json({ error: "Invalid or expired login token." }); }
  });

  const handle = fn => (req, res) => {
    try { return fn(req, res); }
    catch (error) {
      if (Number.isInteger(error?.status)) return res.status(error.status).json({ error: error.message });
      console.error("Community engagement request failed:", error?.message || "Unknown error");
      return res.status(500).json({ error: "Could not complete the community request." });
    }
  };
  const validId = value => /^[1-9][0-9]{0,17}$/.test(String(value || "")) && Number.isSafeInteger(Number(value));
  const admin = (groupId, userId) => {
    const row = db.prepare("SELECT role FROM group_members WHERE group_id = ? AND user_id = ?").get(groupId, userId);
    return row?.role === "admin";
  };
  const emitMembership = (req, groupId, userId, removed = false) => {
    const io = req.app.get("io");
    if (!io) return;
    if (removed) io.in("user:" + userId).socketsLeave("group:" + groupId);
    else io.in("user:" + userId).socketsJoin("group:" + groupId);
    io.to("user:" + userId).emit("groups:updated", { groupId, removed });
    io.to("group:" + groupId).emit("group:members:updated", { groupId });
  };

  router.get("/mine", handle((req, res) => {
    const rows = db.prepare(`
      SELECT r.id AS requestId, r.group_id AS groupId, g.name AS groupName,
        r.created_at AS createdAt
      FROM group_join_requests r JOIN groups g ON g.id = r.group_id
      WHERE r.user_id = ? AND r.status = 'pending' AND g.visibility = 'public'
      ORDER BY r.created_at DESC, r.id DESC LIMIT 50
    `).all(req.auth.userId);
    res.set("Cache-Control", "no-store");
    return res.json({ requests: rows.map(row => ({ ...row, requestId: String(row.requestId), groupId: String(row.groupId) })) });
  }));

  router.delete("/:groupId/request", handle((req, res) => {
    const groupId = req.params.groupId;
    if (!validId(groupId)) return res.status(404).json({ error: "Community not found." });
    const cancel = db.transaction(() => {
      const result = db.prepare("UPDATE group_join_requests SET status = 'cancelled' WHERE group_id = ? AND user_id = ? AND status = 'pending'")
        .run(groupId, req.auth.userId);
      if (!result.changes) return false;
      db.prepare("INSERT INTO group_activity (group_id, actor_id, subject_user_id, event_type, details) VALUES (?, ?, ?, 'join_request_cancelled', 'Member cancelled request')")
        .run(groupId, req.auth.userId, req.auth.userId);
      return true;
    });
    if (!cancel()) return res.status(404).json({ error: "Pending join request not found." });
    const io = req.app.get("io");
    if (io) io.to("group:" + groupId).emit("group:join-request-updated", { groupId });
    res.set("Cache-Control", "no-store");
    return res.json({ message: "Your join request was cancelled." });
  }));

  router.get("/:groupId/requests", handle((req, res) => {
    const groupId = req.params.groupId;
    if (!validId(groupId)) return res.status(404).json({ error: "Community not found." });
    if (!admin(groupId, req.auth.userId)) return res.status(404).json({ error: "Community not found." });
    const rows = db.prepare(`
      SELECT r.id AS requestId, r.user_id AS userId, u.username,
        r.created_at AS createdAt
      FROM group_join_requests r JOIN users u ON u.id = r.user_id
      WHERE r.group_id = ? AND r.status = 'pending'
      ORDER BY r.created_at ASC, r.id ASC LIMIT 100
    `).all(groupId);
    res.set("Cache-Control", "no-store");
    return res.json({ requests: rows.map(row => ({ ...row, requestId: String(row.requestId), userId: String(row.userId) })) });
  }));

  router.post("/:groupId/requests/:requestId/decision", handle((req, res) => {
    const { groupId, requestId } = req.params;
    const decision = req.body?.decision;
    if (!validId(groupId) || !validId(requestId)) return res.status(404).json({ error: "Join request not found." });
    if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ error: "Decision must be approved or rejected." });
    if (!admin(groupId, req.auth.userId)) return res.status(404).json({ error: "Join request not found." });
    const decide = db.transaction(() => {
      const request = db.prepare("SELECT id, user_id AS userId FROM group_join_requests WHERE id = ? AND group_id = ? AND status = 'pending'")
        .get(requestId, groupId);
      if (!request) throw fail(404, "Pending join request not found.");
      if (decision === "approved") {
        const count = db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?").get(groupId).n;
        if (count >= 100) throw fail(409, "This community has reached 100 members.");
        db.prepare("INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'member')").run(groupId, request.userId);
      }
      db.prepare("UPDATE group_join_requests SET status = ?, reviewed_at = CURRENT_TIMESTAMP, reviewed_by = ? WHERE id = ? AND status = 'pending'")
        .run(decision, req.auth.userId, requestId);
      db.prepare("INSERT INTO group_activity (group_id, actor_id, subject_user_id, event_type, details) VALUES (?, ?, ?, ?, ?)")
        .run(groupId, req.auth.userId, request.userId, decision === "approved" ? "join_request_approved" : "join_request_rejected", "Community join request decision");
      const message = decision === "approved" ? "Your request to join the community was approved." : "Your request to join the community was declined.";
      db.prepare("INSERT INTO notifications (user_id, actor_id, type, entity_id, message) VALUES (?, ?, ?, ?, ?)")
        .run(request.userId, req.auth.userId, decision === "approved" ? "community_join_approved" : "community_join_rejected", groupId, message);
      return { userId: String(request.userId), message };
    });
    const result = decide();
    if (decision === "approved") emitMembership(req, groupId, result.userId);
    const io = req.app.get("io");
    if (io) {
      io.to("user:" + result.userId).emit("notifications:update", { type: decision === "approved" ? "community_join_approved" : "community_join_rejected", entityId: groupId });
      io.to("group:" + groupId).emit("group:join-request-updated", { groupId });
    }
    res.set("Cache-Control", "no-store");
    return res.json({ decision, message: decision === "approved" ? "Join request approved." : "Join request rejected." });
  }));

  router.delete("/:groupId/leave", handle((req, res) => {
    const groupId = req.params.groupId;
    if (!validId(groupId)) return res.status(404).json({ error: "Community not found." });
    const leave = db.transaction(() => {
      const member = db.prepare("SELECT role FROM group_members WHERE group_id = ? AND user_id = ?").get(groupId, req.auth.userId);
      if (!member) throw fail(404, "Community membership not found.");
      if (member.role === "admin") {
        const others = db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id = ? AND role = 'admin' AND user_id != ?").get(groupId, req.auth.userId).n;
        if (others === 0) throw fail(409, "Assign another admin before leaving this community.");
      }
      db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").run(groupId, req.auth.userId);
      db.prepare("INSERT INTO group_activity (group_id, actor_id, subject_user_id, event_type, details) VALUES (?, ?, ?, 'member_left', 'Member left community')")
        .run(groupId, req.auth.userId, req.auth.userId);
    });
    leave();
    emitMembership(req, groupId, req.auth.userId, true);
    res.set("Cache-Control", "no-store");
    return res.json({ message: "You left the community." });
  }));

  return router;
}

module.exports = { createCommunityEngagementRouter };
