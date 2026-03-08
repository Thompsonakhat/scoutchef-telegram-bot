import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";

function tokenKey(token) {
  return `${String(token.chain || "unknown").toLowerCase()}:${String(token.contractAddress || token.symbol || token.name || "unknown").toLowerCase()}`;
}

export async function upsertTokenSnapshot(token) {
  const key = tokenKey(token);
  const db = await getDb();
  if (!db || isMemoryMode()) {
    const existing = memoryStore.tokenSnapshots.get(key) || { createdAt: new Date() };
    memoryStore.tokenSnapshots.set(key, { ...existing, ...token, tokenKey: key, updatedAt: new Date() });
    return memoryStore.tokenSnapshots.get(key);
  }

  try {
    const mutable = { ...token, tokenKey: key };
    delete mutable._id;
    delete mutable.createdAt;
    await db.collection("token_snapshots").updateOne(
      { tokenKey: key },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { ...mutable, updatedAt: new Date() }
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[db] write failure", { collection: "token_snapshots", operation: "updateOne", error: err?.message || String(err) });
  }
}

export async function getRecentTokenByIdentifier(identifier) {
  const query = String(identifier || "").trim().toLowerCase();
  const db = await getDb();
  if (!db || isMemoryMode()) {
    for (const value of memoryStore.tokenSnapshots.values()) {
      const values = [value.contractAddress, value.symbol, value.name].map((v) => String(v || "").toLowerCase());
      if (values.includes(query)) return value;
    }
    return null;
  }

  try {
    return await db.collection("token_snapshots").findOne({
      $or: [
        { contractAddressLower: query },
        { symbolLower: query },
        { nameLower: query }
      ]
    });
  } catch (err) {
    console.error("[db] read failure", { collection: "token_snapshots", operation: "findOne", error: err?.message || String(err) });
    return null;
  }
}
