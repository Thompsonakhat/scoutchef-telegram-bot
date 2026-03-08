import { InputFile } from "grammy";
import { cfg } from "../lib/config.js";
import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";
import { getUserSettings } from "./settingsStore.js";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function tokenKey(token) {
  return `${String(token.chain || "unknown").toLowerCase()}:${String(token.contractAddress || token.symbol || token.name || "unknown").toLowerCase()}`;
}

export function buildAlertPayload(token, scoreResult) {
  const label = token.alertKind === "new_pair" ? "New pair" : "Trending";
  return [
    `${label} alert`,
    `${token.name || token.symbol || "Unknown token"} (${token.symbol || "n/a"})`,
    `Chain: ${token.chain}`,
    `Score: ${scoreResult.score}/100`,
    `Why: ${scoreResult.explanation}`,
    `Contract: ${token.contractAddress || "n/a"}`,
    `Liquidity: ${token.liquidityUsd ? `$${Math.round(token.liquidityUsd).toLocaleString()}` : "n/a"}`,
    `Volume 24h: ${token.volume24hUsd ? `$${Math.round(token.volume24hUsd).toLocaleString()}` : "n/a"}`,
    `Holders: ${token.holders || "n/a"}`,
    `Links: ${token.url || "n/a"}`
  ].join("\n");
}

async function getUsersForAlerts() {
  const db = await getDb();
  if (!db || isMemoryMode()) {
    return [...memoryStore.settings.keys()].map((userId) => ({ userId }));
  }

  try {
    return await db.collection("user_settings").find({}).project({ userId: 1 }).toArray();
  } catch (err) {
    console.error("[db] read failure", { collection: "user_settings", operation: "find", error: safeErr(err) });
    return [];
  }
}

async function wasRecentlySent(userId, token, alertKind) {
  const key = `${userId}:${tokenKey(token)}:${alertKind}`;
  const bucket = Math.floor(Date.now() / (cfg.ALERT_COOLDOWN_MINUTES * 60000));
  const db = await getDb();

  if (!db || isMemoryMode()) {
    return memoryStore.alertHistory.has(`${key}:${bucket}`);
  }

  try {
    const row = await db.collection("alert_history").findOne({ userId: String(userId), tokenKey: tokenKey(token), alertKind, sentBucket: bucket });
    return !!row;
  } catch (err) {
    console.error("[db] read failure", { collection: "alert_history", operation: "findOne", error: safeErr(err) });
    return false;
  }
}

async function markSent(userId, token, alertKind) {
  const tokenK = tokenKey(token);
  const bucket = Math.floor(Date.now() / (cfg.ALERT_COOLDOWN_MINUTES * 60000));
  const db = await getDb();

  if (!db || isMemoryMode()) {
    memoryStore.alertHistory.set(`${userId}:${tokenK}:${alertKind}:${bucket}`, { sentAt: new Date() });
    if (memoryStore.alertHistory.size > 5000) {
      const first = memoryStore.alertHistory.keys().next().value;
      if (first) memoryStore.alertHistory.delete(first);
    }
    return;
  }

  try {
    await db.collection("alert_history").updateOne(
      { userId: String(userId), tokenKey: tokenK, alertKind, sentBucket: bucket },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { sentAt: new Date(), updatedAt: new Date() }
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[db] write failure", { collection: "alert_history", operation: "updateOne", error: safeErr(err) });
  }
}

async function sendAlert(bot, chatId, text) {
  try {
    await bot.api.sendMessage(chatId, text, { disable_web_page_preview: true });
    console.log("[alerts] send success", { chatId: String(chatId) });
  } catch (err) {
    console.error("[alerts] send failure", { chatId: String(chatId), error: safeErr(err) });
    try {
      const fallbackBuffer = Buffer.from(text, "utf8");
      await bot.api.sendDocument(chatId, new InputFile(fallbackBuffer, "alert.txt"), { caption: "Alert fallback" });
      console.warn("[alerts] send fallback", { chatId: String(chatId), mode: "document" });
    } catch (fallbackErr) {
      console.error("[alerts] send fallback failure", { chatId: String(chatId), error: safeErr(fallbackErr) });
    }
  }
}

export async function dispatchAlertsForToken(bot, token, payload) {
  const users = await getUsersForAlerts();
  for (const row of users) {
    const settings = await getUserSettings(row.userId);
    if (!settings.alertsEnabled) continue;
    if (!settings.chains.includes(String(token.chain || "").toLowerCase())) continue;
    if (token.alertKind === "new_pair" && !settings.monitorNewPairs) continue;
    if (token.alertKind === "trending" && !settings.monitorTrending) continue;
    if ((token.score || 0) < settings.alertThreshold) continue;
    if (await wasRecentlySent(row.userId, token, token.alertKind)) continue;

    await sendAlert(bot, row.userId, payload);
    await markSent(row.userId, token, token.alertKind);
  }
}
