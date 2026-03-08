import { getDb, isMemoryMode } from "./db.js";

const mem = new Map();
const COL = "memory_messages";

function keyOf(platform, userId, chatId) {
  return `${platform}:${userId || ""}:${chatId || ""}`;
}

function sanitize(text) {
  return String(text || "").replace(/(Bearer\s+[A-Za-z0-9._-]+)/gi, "[redacted]").slice(0, 4000);
}

export async function addTurn({ mongoUri, platform, userId, chatId, role, text }) {
  const doc = {
    platform,
    userId: String(userId || ""),
    chatId: String(chatId || ""),
    role,
    text: sanitize(text),
    ts: new Date()
  };

  const db = await getDb();
  if (!db || isMemoryMode()) {
    const key = keyOf(platform, userId, chatId);
    const list = mem.get(key) || [];
    list.push(doc);
    while (list.length > 20) list.shift();
    mem.set(key, list);
    return;
  }

  try {
    await db.collection(COL).insertOne(doc);
  } catch (err) {
    console.error("[db] write failure", { collection: COL, operation: "insertOne", error: err?.message || String(err) });
  }
}

export async function getRecentTurns({ platform, userId, chatId, limit = 14 }) {
  const db = await getDb();
  if (!db || isMemoryMode()) {
    return (mem.get(keyOf(platform, userId, chatId)) || []).slice(-limit).map((item) => ({ role: item.role, text: item.text }));
  }

  try {
    const rows = await db.collection(COL).find({ platform, userId: String(userId || ""), chatId: String(chatId || "") }).sort({ ts: -1 }).limit(limit).toArray();
    return rows.reverse().map((item) => ({ role: item.role, text: item.text }));
  } catch (err) {
    console.error("[db] read failure", { collection: COL, operation: "find", error: err?.message || String(err) });
    return [];
  }
}

export async function clearUserMemory({ platform, userId, chatId }) {
  const db = await getDb();
  if (!db || isMemoryMode()) {
    mem.delete(keyOf(platform, userId, chatId));
    return;
  }

  try {
    await db.collection(COL).deleteMany({ platform, userId: String(userId || ""), chatId: String(chatId || "") });
  } catch (err) {
    console.error("[db] delete failure", { collection: COL, operation: "deleteMany", error: err?.message || String(err) });
  }
}
