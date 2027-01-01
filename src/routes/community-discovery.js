"use strict";

const express = require("express");
const jwt = require("jsonwebtoken");

function createCommunityDiscoveryRouter({ db, jwtSecret, jwtImplementation = jwt } = {}) {
  if (!db || typeof db.prepare !== "function") throw new TypeError("A SQLite database is required.");
  const router = express.Router();
  const fail = (status, message) => Object.assign(new Error(message), { status });

  router.use((req, res, next) => {
    if (typeof jwtSecret !== "string" || jwtSecret.length < 32) return res.status(503).json({ error: "Community discovery authentication is not configured." });
    const [scheme, token] = String(req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token) return res.status(401).json({ error: "Login required." });
    try {
      req.auth = jwtImplementation.verify(token, jwtSecret, { issuer: "waltajjii", audience: "waltajjii-users" });
      if (!req.auth?.userId) return res.status(401).json({ error: "Invalid or expired login token." });
      return next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired login token." });
    }
  });

  const handle = fn => (req, res) => {
    try { return fn(req, res); }
    catch (error) {
      if (Number.isInteger(error?.status)) return res.status(error.status).json({ error: error.message });
      console.error("Community discovery request failed:", error?.message || "Unknown error");
      return res.status(500).json({ error: "Could not complete the community request." });
    }
  };

  // Only explicitly public communities and their intentionally public metadata are returned.
  router.get("/discover", handle((req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (query.length > 80) return res.status(400).json({ error: "Search text must be 80 characters or fewer." });
    const rawLimit = req.query.limit == null ? 20 : Number(req.query.limit);
    if (!Number.isSafeInteger(rawLimit) || rawLimit < 1 || rawLimit > 30) {
      return res.status(400).json({ error: "Choose a page size from 1 to 30." });
    }
    const before = req.query.before == null || req.query.before === "" ? null : String(req.query.before);
    if (before !== null && !/^[1-9][0-9]{0,17}$/.test(before)) {
      return res.status(400).json({ error: "Invalid community page cursor." });
    }
    const rows = db.prepare(`
      SELECT g.id, g.name, g.description,
        g.approval_required AS approvalRequired,
        COUNT(DISTINCT members.user_id) AS memberCount,
        CASE WHEN mine.user_id IS NULL THEN 0 ELSE 1 END AS isMember,
        (SELECT r.status FROM group_join_requests r
          WHERE r.group_id = g.id AND r.user_id = ? AND r.status = 'pending'
          LIMIT 1) AS joinRequestStatus
      FROM groups g
      LEFT JOIN group_members members ON members.group_id = g.id
      LEFT JOIN group_members mine ON mine.group_id = g.id AND mine.user_id = ?
      WHERE g.visibility = 'public'
        AND (? = '' OR instr(lower(g.name), lower(?)) > 0 OR instr(lower(g.description), lower(?)) > 0)
        AND (? IS NULL OR g.id < ?)
      GROUP BY g.id, mine.user_id
      ORDER BY g.id DESC
      LIMIT ?
    `).all(req.auth.userId, req.auth.userId, query, query, query, before, before, rawLimit + 1);
    const hasMore = rows.length > rawLimit;
    const communities = rows.slice(0, rawLimit).map(row => ({
      id: String(row.id),
      name: row.name,
      description: row.description,
      memberCount: Number(row.memberCount),
      approvalRequired: Boolean(row.approvalRequired),
      isMember: Boolean(row.isMember),
      joinRequestStatus: row.joinRequestStatus || null
    }));
    res.set("Cache-Control", "no-store");
    return res.json({
      communities,
      nextBefore: hasMore && communities.length ? communities[communities.length - 1].id : null
    });
  }));

  router.post("/:id/join", handle((req, res) => {
    const groupId = String(req.params.id || "");
    if (!/^[1-9][0-9]{0,17}$/.test(groupId) || !Number.isSafeInteger(Number(groupId))) {
      return res.status(404).json({ error: "Community not found." });
    }
    const userId = req.auth.userId;
    const join = db.transaction(() => {
      const group = db.prepare("SELECT id, name, visibility, approval_required AS approvalRequired FROM groups WHERE id = ?").get(Number(groupId));
      if (!group || group.visibility !== "public") throw fail(404, "Community not found.");
      if (db.prepare("SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?").get(groupId, userId)) {
        throw fail(409, "You are already a member of this community.");
      }
      const count = db.prepare("SELECT COUNT(*) AS n FROM group_members WHERE group_id = ?").get(groupId).n;
      if (count >= 100) throw fail(409, "This community has reached 100 members.");
      if (group.approvalRequired) {
        const pending = db.prepare("SELECT id FROM group_join_requests WHERE group_id = ? AND user_id = ? AND status = 'pending'").get(groupId, userId);
        if (pending) throw fail(409, "Your request is already awaiting admin approval.");
        const request = db.prepare("INSERT INTO group_join_requests (group_id, user_id) VALUES (?, ?)").run(groupId, userId);
        db.prepare("INSERT INTO group_activity (group_id, actor_id, subject_user_id, event_type, details) VALUES (?, ?, ?, 'join_requested', 'Public community discovery')").run(groupId, userId, userId);
        return { pending: true, requestId: String(request.lastInsertRowid), groupId };
      }
      db.prepare("INSERT INTO group_members (group_id, user_id, role) VALUES (?, ?, 'member')").run(groupId, userId);
      db.prepare("INSERT INTO group_activity (group_id, actor_id, subject_user_id, event_type, details) VALUES (?, ?, ?, 'member_joined', 'Public community discovery')").run(groupId, userId, userId);
      return { joined: true, groupId };
    });
    let result;
    try { result = join(); }
    catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_PRIMARYKEY" || error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({ error: "You are already a member or have a pending request." });
      }
      throw error;
    }
    const io = req.app.get("io");
    if (io && result.joined) {
      io.in("user:" + userId).socketsJoin("group:" + groupId);
      io.to("user:" + userId).emit("groups:updated", { groupId });
      io.to("group:" + groupId).emit("group:members:updated", { groupId });
    } else if (io && result.pending) {
      io.to("group:" + groupId).emit("group:join-request", { groupId, requestId: result.requestId });
    }
    res.set("Cache-Control", "no-store");
    return res.status(result.pending ? 202 : 201).json({
      message: result.pending ? "Your request has been sent to the community admins." : "You joined the community.",
      ...result
    });
  }));

  return router;
}

module.exports = { createCommunityDiscoveryRouter };
