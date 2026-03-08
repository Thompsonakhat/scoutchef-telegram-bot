import { cfg } from "../lib/config.js";
import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";

function defaults(userId) {
  return {
    userId: String(userId || ""),
    chains: [...cfg.DEFAULT_CHAINS],
    alertThreshold: cfg.DEFAULT_ALERT_THRESHOLD,
    monitorNewPairs: cfg.DEFAULT_MONITOR_NEW_PAIRS,
    monitorTrending: cfg.DEFAULT_MONITOR_TRENDING,
    alertsEnabled: cfg.DEFAULT_ALERTS_ENABLED,
    cadenceMinutes: Math.max(1, Math.min(5, Math.round(cfg.POLL_INTERVAL_MS / 60000))),
    digestStyle: "compact"
  };
}

export async function getUserSettings(userId) {
  const id = String(userId || "");
  const db = await getDb();
  if (!db || isMemoryMode()) {
    if (!memoryStore.settings.has(id)) memoryStore.settings.set(id, defaults(id));
    return memoryStore.settings.get(id);
  }

  try {
    const row = await db.collection("user_settings").findOne({ userId: id });
    return { ...defaults(id), ...(row || {}) };
  } catch (err) {
    console.error("[db] read failure", { collection: "user_settings", operation: "findOne", error: err?.message || String(err) });
    return defaults(id);
  }
}

export async function updateUserSettings(userId, patch) {
  const id = String(userId || "");
  const mutable = { ...patch };
  delete mutable._id;
  delete mutable.createdAt;

  const next = { ...defaults(id), ...(await getUserSettings(id)), ...mutable, updatedAt: new Date() };
  const db = await getDb();
  if (!db || isMemoryMode()) {
    const existing = memoryStore.settings.get(id) || defaults(id);
    memoryStore.settings.set(id, { ...existing, ...mutable, updatedAt: new Date() });
    return memoryStore.settings.get(id);
  }

  try {
    await db.collection("user_settings").updateOne(
      { userId: id },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { ...mutable, updatedAt: new Date() }
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[db] write failure", { collection: "user_settings", operation: "updateOne", error: err?.message || String(err) });
  }

  return next;
}
