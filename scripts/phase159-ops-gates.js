"use strict";

function requireMaintenanceWindow(env = process.env) {
  if (!env || env.PHASE159_MAINTENANCE_WINDOW !== "CONFIRMED") {
    throw new Error("Set PHASE159_MAINTENANCE_WINDOW=CONFIRMED only during an approved isolated maintenance window.");
  }
}

function inspectRotationInventory(keyring, rows) {
  if (!keyring || keyring.activeKeyId === "legacy") {
    throw new Error("Rotation requires a newly provisioned active key ID; legacy-only configuration is not a rotation.");
  }
  const inventory = {};
  for (const row of rows) {
    const parts = String(row.registration_number_enc || "").split(".");
    const keyId = parts[0] === "v2" ? parts[1] : parts[0] === "v1" ? "legacy" : "invalid";
    if (!keyring.keys[keyId]) throw new Error("Missing encryption key for a stored record.");
    inventory[keyId] = (inventory[keyId] || 0) + 1;
  }
  if (!Object.keys(inventory).some(id => id !== keyring.activeKeyId)) {
    throw new Error("No records use an old key; refusing a no-op rotation.");
  }
  return inventory;
}

module.exports = { requireMaintenanceWindow, inspectRotationInventory };
