import { cfg } from "../lib/config.js";
import { summarizeRiskText } from "../lib/ai.js";
import { getDb, isMemoryMode } from "../lib/db.js";
import { memoryStore } from "./state.js";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function makeKey(token) {
  return `${String(token.chain || "unknown").toLowerCase()}:${String(token.contractAddress || token.symbol || token.name || "unknown").toLowerCase()}`;
}

async function getCached(key) {
  const db = await getDb();
  if (!db || isMemoryMode()) {
    return memoryStore.riskSummaries.get(key) || null;
  }

  try {
    return await db.collection("risk_summaries").findOne({ tokenKey: key });
  } catch (err) {
    console.error("[db] read failure", { collection: "risk_summaries", operation: "findOne", error: safeErr(err) });
    return null;
  }
}

async function saveCached(key, value) {
  const db = await getDb();
  if (!db || isMemoryMode()) {
    memoryStore.riskSummaries.set(key, value);
    return;
  }

  const mutable = { ...value };
  delete mutable._id;
  delete mutable.createdAt;

  try {
    await db.collection("risk_summaries").updateOne(
      { tokenKey: key },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: { ...mutable, updatedAt: new Date() }
      },
      { upsert: true }
    );
  } catch (err) {
    console.error("[db] write failure", { collection: "risk_summaries", operation: "updateOne", error: safeErr(err) });
  }
}

async function callExternalRiskService(token) {
  if (!cfg.RISK_API_URL) return null;
  console.log("[risk] call start", { external: true, chain: token.chain });
  try {
    const response = await fetch(cfg.RISK_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cfg.RISK_API_KEY ? { Authorization: `Bearer ${cfg.RISK_API_KEY}` } : {})
      },
      body: JSON.stringify({ token })
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(safeErr({ response: { data: json }, message: `HTTP ${response.status}` }));
    }
    console.log("[risk] call success", { external: true, chain: token.chain });
    return json;
  } catch (err) {
    console.error("[risk] call failure", { external: true, error: safeErr(err) });
    return null;
  }
}

export async function getRiskSummary(token) {
  const key = makeKey(token);
  const cached = await getCached(key);
  if (cached && cached.expiresAt && new Date(cached.expiresAt).getTime() > Date.now()) {
    return cached;
  }

  const warnings = [];
  if ((token.liquidityUsd || 0) < 10000) warnings.push("low liquidity");
  if ((token.holders || 0) > 0 && (token.holders || 0) < 150) warnings.push("limited holder base");
  if ((token.ageMinutes || 0) < 120) warnings.push("very new token history");
  if ((token.volume24hUsd || 0) > 0 && (token.liquidityUsd || 0) > 0 && token.volume24hUsd > token.liquidityUsd * 8) warnings.push("volume appears unusually high versus liquidity");

  const external = await callExternalRiskService(token);
  let summary = external?.summary || external?.output?.summary || "";
  if (!summary) {
    const prompt = `Token: ${token.name || token.symbol || token.contractAddress}. Chain: ${token.chain}. Liquidity USD: ${token.liquidityUsd || 0}. Volume 24h USD: ${token.volume24hUsd || 0}. Holders: ${token.holders || 0}. Age minutes: ${token.ageMinutes || 0}. Warnings: ${warnings.join(", ") || "none"}.`;
    summary = await summarizeRiskText(prompt, { token: key });
  }

  const result = {
    tokenKey: key,
    summary,
    warnings,
    expiresAt: new Date(Date.now() + 30 * 60 * 1000)
  };

  await saveCached(key, result);
  return result;
}
