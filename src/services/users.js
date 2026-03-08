import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";

export async function ensureUser(from) {
  const userId = String(from?.id || "");
  if (!userId) return null;

  const doc = {
    userId,
    username: from?.username || "",
    firstName: from?.first_name || "",
    lastName: from?.last_name || "",
    updatedAt: new Date()
  };

  const db = await getDb();
  if (!db || isMemoryMode()) {
    const existing = memoryStore.users.get(userId) || { createdAt: new Date() };
    memoryStore.users.set(userId, { ...existing, ...doc });
    return memoryStore.users.get(userId);
  }

  try {
    await db.collection("users").updateOne(
      { userId },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { ...doc }
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[db] write failure", { collection: "users", operation: "updateOne", error: err?.message || String(err) });
  }

  return doc;
}
