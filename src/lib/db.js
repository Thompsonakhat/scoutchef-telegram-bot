import { MongoClient } from "mongodb";
import { cfg } from "./config.js";

let client = null;
let db = null;
let memoryMode = false;

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

export async function connectDb() {
  if (db || memoryMode) return db;
  if (!cfg.MONGODB_URI) {
    memoryMode = true;
    console.warn("[db] MONGODB_URI missing, using in-memory fallback");
    return null;
  }

  try {
    client = new MongoClient(cfg.MONGODB_URI, { maxPoolSize: 5, ignoreUndefined: true });
    await client.connect();
    db = client.db();
    console.log("[db] connected", { mongoUriSet: true });
    await ensureIndexes();
    return db;
  } catch (err) {
    memoryMode = true;
    console.error("[db] connect failure", { error: safeErr(err) });
    return null;
  }
}

export async function getDb() {
  if (db || memoryMode) return db;
  return connectDb();
}

export function isMemoryMode() {
  return memoryMode || !db;
}

async function ensureIndexes() {
  if (!db) return;
  try {
    await db.collection("users").createIndex({ userId: 1 }, { unique: true });
    await db.collection("user_settings").createIndex({ userId: 1 }, { unique: true });
    await db.collection("watchlists").createIndex({ userId: 1 });
    await db.collection("alert_history").createIndex({ userId: 1, tokenKey: 1, alertKind: 1, sentBucket: 1 }, { unique: true });
    await db.collection("memory_messages").createIndex({ userId: 1, ts: -1 });
    await db.collection("token_snapshots").createIndex({ chain: 1, contractAddress: 1 }, { unique: true, sparse: true });
    await db.collection("risk_summaries").createIndex({ tokenKey: 1 }, { unique: true });
  } catch (err) {
    console.error("[db] ensureIndexes failure", { operation: "ensureIndexes", error: safeErr(err) });
  }
}
