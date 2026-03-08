import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";

function norm(token) {
  return String(token || "").trim();
}

export async function getWatchlist(userId) {
  const id = String(userId || "");
  const db = await getDb();
  if (!db || isMemoryMode()) {
    return memoryStore.watchlists.get(id) || [];
  }

  try {
    const rows = await db.collection("watchlists").find({ userId: id }).sort({ createdAt: 1 }).toArray();
    return rows.map((row) => ({ token: row.token }));
  } catch (err) {
    console.error("[db] read failure", { collection: "watchlists", operation: "find", error: err?.message || String(err) });
    return [];
  }
}

export async function addWatchItem(userId, token) {
  const id = String(userId || "");
  const clean = norm(token);
  const db = await getDb();
  if (!db || isMemoryMode()) {
    const list = memoryStore.watchlists.get(id) || [];
    const exists = list.some((item) => item.token.toLowerCase() === clean.toLowerCase());
    if (!exists) list.push({ token: clean, createdAt: new Date() });
    memoryStore.watchlists.set(id, list);
    return { added: !exists, token: clean };
  }

  try {
    const existing = await db.collection("watchlists").findOne({ userId: id, tokenLower: clean.toLowerCase() });
    if (existing) return { added: false, token: clean };
    await db.collection("watchlists").insertOne({ userId: id, token: clean, tokenLower: clean.toLowerCase(), createdAt: new Date(), updatedAt: new Date() });
    return { added: true, token: clean };
  } catch (err) {
    console.error("[db] write failure", { collection: "watchlists", operation: "insertOne", error: err?.message || String(err) });
    return { added: false, token: clean };
  }
}

export async function removeWatchItem(userId, token) {
  const id = String(userId || "");
  const clean = norm(token);
  const db = await getDb();
  if (!db || isMemoryMode()) {
    const list = memoryStore.watchlists.get(id) || [];
    const next = list.filter((item) => item.token.toLowerCase() !== clean.toLowerCase());
    memoryStore.watchlists.set(id, next);
    return next.length !== list.length;
  }

  try {
    const result = await db.collection("watchlists").deleteOne({ userId: id, tokenLower: clean.toLowerCase() });
    return result.deletedCount > 0;
  } catch (err) {
    console.error("[db] write failure", { collection: "watchlists", operation: "deleteOne", error: err?.message || String(err) });
    return false;
  }
}
