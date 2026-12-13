"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const Database = require("better-sqlite3");
const jwt = require("jsonwebtoken");
const { createOrganizationsRouter } = require("../src/routes/organizations");

const SECRET = "phase159-test-secret-that-is-not-used-in-production";
const KEY = Buffer.alloc(32, 7);
const AUDIT_KEY = Buffer.alloc(32, 9);

async function fixture(t) {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      totp_enabled_at TEXT
    );
    INSERT INTO users (id, username, role) VALUES (1, 'applicant', 'member'), (2, 'reviewer', 'admin'), (3, 'another-user', 'member');
  `);
  const app = express();
  app.use(express.json());
  app.use("/api/organizations", createOrganizationsRouter({ db, jwtSecret: SECRET, encryptionKey: KEY, auditKey: AUDIT_KEY }));
  const server = await new Promise(resolve => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
  });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/organizations";
  const token = userId => jwt.sign({ userId }, SECRET, { issuer: "waltajjii", audience: "waltajjii-users", expiresIn: "1h" });
  const request = (path, { userId, method = "GET", body } = {}) => fetch(base + path, {
    method,
    headers: {
      ...(userId ? { Authorization: "Bearer " + token(userId) } : {}),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  return { db, request };
}

const application = {
  legalName: "Jimma Regional Learning Association PLC",
  displayName: "Jimma Learning Association",
  type: "education",
  description: "Community education and skills development.",
  country: "Ethiopia",
  city: "Jimma",
  website: "https://example.org",
  publicEmail: "contact@example.org",
  registryAuthority: "Oromia Trade Bureau",
  registrationNumber: "OR-REG-2026-001928",
  notes: "Registration certificate available for authorized review."
};

test("organization directory requires authentication and returns only verified published records", async t => {
  const { request, db } = await fixture(t);
  const anonymous = await request("/");
  assert.equal(anonymous.status, 401);

  const created = await request("/applications", { userId: 1, method: "POST", body: { ...application, verificationStatus: "verified", isPublished: true } });
  assert.equal(created.status, 201);
  const createdBody = await created.json();
  const id = createdBody.organization.id;
  assert.equal(createdBody.organization.verificationStatus, "pending");

  const stored = db.prepare("SELECT verification_status, is_published FROM organizations WHERE id = ?").get(id);
  assert.deepEqual(stored, { verification_status: "pending", is_published: 0 });
  const encrypted = db.prepare("SELECT registration_number_enc FROM organization_verification_applications WHERE organization_id = ?").get(id).registration_number_enc;
  assert.ok(!encrypted.includes(application.registrationNumber), "registry number must not be stored in plaintext");
  const confidentialColumns = db.prepare("SELECT legal_name FROM organizations WHERE id = ?").get(id);
  const privateFields = db.prepare("SELECT registry_authority, applicant_notes FROM organization_verification_applications WHERE organization_id = ?").get(id);
  assert.equal(confidentialColumns.legal_name, "Confidential pending verification");
  assert.equal(privateFields.registry_authority, "Encrypted application data");
  assert.equal(privateFields.applicant_notes, "");

  const beforeApproval = await request("/?q=Jimma", { userId: 3 });
  assert.equal(beforeApproval.status, 200);
  assert.deepEqual((await beforeApproval.json()).organizations, []);

  const forbiddenQueue = await request("/admin/reviews", { userId: 1 });
  assert.equal(forbiddenQueue.status, 403);
  const queue = await request("/admin/reviews", { userId: 2 });
  assert.equal(queue.status, 200);
  const queueBody = await queue.json();
  assert.equal(queueBody.applications[0].legalName, application.legalName);
  assert.equal(queueBody.applications[0].registryAuthority, application.registryAuthority);
  assert.equal(queueBody.applications[0].registrationNumber, application.registrationNumber);
  assert.equal(queueBody.applications[0].notes, application.notes);

  const forbiddenReview = await request("/admin/" + id + "/review", {
    userId: 1, method: "POST", body: { decision: "verified", reason: "Checked the official registry." }
  });
  assert.equal(forbiddenReview.status, 403);

  const approved = await request("/admin/" + id + "/review", {
    userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed with the issuing registry." }
  });
  assert.equal(approved.status, 200);
  assert.equal((await approved.json()).verificationStatus, "verified");

  const directory = await request("/?q=Jimma&type=education&country=Ethiopia", { userId: 3 });
  assert.equal(directory.status, 200);
  const directoryBody = await directory.json();
  assert.equal(directoryBody.pagination.total, 1);
  assert.equal(directoryBody.organizations[0].name, application.displayName);
  assert.equal(directoryBody.organizations[0].verificationStatus, undefined);
  assert.equal(directoryBody.organizations[0].registrationNumber, undefined);
  assert.equal(directoryBody.organizations[0].legalName, undefined);

  const detail = await request("/" + id, { userId: 3 });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).organization.name, application.displayName);

  const invalidTransition = await request("/admin/" + id + "/review", {
    userId: 2, method: "POST", body: { decision: "rejected", reason: "Attempt to reverse approval." }
  });
  assert.equal(invalidTransition.status, 409);
  assert.equal(db.prepare("SELECT COUNT(*) AS total FROM organization_verification_reviews WHERE organization_id = ?").get(id).total, 1);
});

test("invalid website schemes and malformed directory filters are rejected", async t => {
  const { request } = await fixture(t);
  const invalidApplication = await request("/applications", {
    userId: 1, method: "POST", body: { ...application, website: "http://unsafe.example.org" }
  });
  assert.equal(invalidApplication.status, 400);

  const invalidType = await request("/?type=unknown", { userId: 1 });
  assert.equal(invalidType.status, 400);
  const invalidLimit = await request("/?limit=500", { userId: 1 });
  assert.equal(invalidLimit.status, 400);
  const oversizedSearch = await request("/?q=" + "x".repeat(81), { userId: 1 });
  assert.equal(oversizedSearch.status, 400);
  const malformedOptionalField = await request("/applications", {
    userId: 1, method: "POST", body: { ...application, description: { unexpected: "object" } }
  });
  assert.equal(malformedOptionalField.status, 400);
});

test("suspended and rejected organizations are excluded from the directory", async t => {
  const { request } = await fixture(t);
  const create = async displayName => {
    const response = await request("/applications", {
      userId: 1, method: "POST", body: { ...application, displayName }
    });
    assert.equal(response.status, 201);
    return (await response.json()).organization.id;
  };
  const suspendedId = await create("Jimma Skills Center");
  await request("/admin/" + suspendedId + "/review", {
    userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed registration details." }
  });
  await request("/admin/" + suspendedId + "/review", {
    userId: 2, method: "POST", body: { decision: "suspended", reason: "Suspended after compliance review." }
  });
  const rejectedId = await create("Oromia Future Initiative");
  await request("/admin/" + rejectedId + "/review", {
    userId: 2, method: "POST", body: { decision: "rejected", reason: "Registry record could not be confirmed." }
  });
  const directory = await request("/", { userId: 3 });
  assert.equal(directory.status, 200);
  assert.deepEqual((await directory.json()).organizations, []);
});

test("verified organizations are suspended if their last active owner account is deleted", async t => {
  const { request, db } = await fixture(t);
  const created = await request("/applications", { userId: 1, method: "POST", body: application });
  const id = (await created.json()).organization.id;
  const approved = await request("/admin/" + id + "/review", {
    userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed registration details." }
  });
  assert.equal(approved.status, 200);

  // Deleting an administrator must not break a verified organization's integrity.
  db.prepare("DELETE FROM users WHERE id = 2").run();
  let row = db.prepare("SELECT verification_status, is_published, verified_by FROM organizations WHERE id = ?").get(id);
  assert.deepEqual(row, { verification_status: "verified", is_published: 1, verified_by: null });
  const retainedReview = db.prepare("SELECT reviewer_user_id, reviewer_user_id_snapshot, reviewer_username FROM organization_verification_reviews WHERE organization_id = ?").get(id);
  assert.equal(retainedReview.reviewer_user_id, null);
  assert.equal(retainedReview.reviewer_user_id_snapshot, 2);
  assert.equal(retainedReview.reviewer_username, "reviewer");

  // The last owner leaving must immediately remove the organization from public discovery.
  db.prepare("DELETE FROM users WHERE id = 1").run();
  row = db.prepare("SELECT verification_status, is_published, created_by FROM organizations WHERE id = ?").get(id);
  assert.deepEqual(row, { verification_status: "suspended", is_published: 0, created_by: null });
});

test("ownership changes suspend a verified organization when the last active owner is removed or demoted", async t => {
  const { request, db } = await fixture(t);
  const created = await request("/applications", { userId: 1, method: "POST", body: application });
  const id = (await created.json()).organization.id;
  await request("/admin/" + id + "/review", {
    userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed registration details." }
  });
  db.prepare("UPDATE organization_members SET status = 'revoked' WHERE organization_id = ? AND user_id = 1").run(id);
  let row = db.prepare("SELECT verification_status, is_published FROM organizations WHERE id = ?").get(id);
  assert.deepEqual(row, { verification_status: "suspended", is_published: 0 });
});

test("review history rejects mutation and deletion and retains a valid integrity chain after reviewer deletion", async t => {
  const { request, db } = await fixture(t);
  const created = await request("/applications", { userId: 1, method: "POST", body: application });
  const id = (await created.json()).organization.id;
  await request("/admin/" + id + "/review", {
    userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed registration details." }
  });
  assert.throws(() => db.prepare("UPDATE organization_verification_reviews SET reason = 'tampered audit entry' WHERE organization_id = ?").run(id));
  assert.throws(() => db.prepare("DELETE FROM organization_verification_reviews WHERE organization_id = ?").run(id));
  db.prepare("DELETE FROM users WHERE id = 2").run();
  const { verifyReviewChain } = require("../src/organizations/review-audit");
  assert.doesNotThrow(() => verifyReviewChain(db, AUDIT_KEY));
  db.exec("DROP TRIGGER trg_organization_reviews_immutable_update");
  db.prepare("UPDATE organization_verification_reviews SET event_hash = ? WHERE organization_id = ?").run("0".repeat(64), id);
  assert.throws(() => verifyReviewChain(db, AUDIT_KEY), /integrity check failed/);
});


test("ownerless pending organizations cannot be verified", async t => {
  const { request, db } = await fixture(t);
  const created = await request("/applications", { userId: 1, method: "POST", body: application });
  const id = (await created.json()).organization.id;
  db.prepare("UPDATE organization_members SET status = ? WHERE organization_id = ? AND user_id = ?").run("revoked", id, 1);
  const response = await request("/admin/" + id + "/review", { userId: 2, method: "POST", body: { decision: "verified", reason: "Confirmed registration details." } });
  assert.equal(response.status, 409);
  assert.deepEqual(db.prepare("SELECT verification_status, is_published FROM organizations WHERE id = ?").get(id), { verification_status: "pending", is_published: 0 });
});