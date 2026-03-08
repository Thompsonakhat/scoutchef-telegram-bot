import { cfg } from "../lib/config.js";
import { fetchMarketCandidates } from "../services/marketData.js";
import { scoreToken } from "../services/scoring.js";
import { buildAlertPayload, dispatchAlertsForToken } from "../services/alerts.js";
import { upsertTokenSnapshot } from "../services/tokenStore.js";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let started = false;
let lastMemLog = 0;

export async function startMonitorLoop(bot) {
  if (started) return;
  started = true;
  console.log("[monitor] loop started", { intervalMs: cfg.POLL_INTERVAL_MS });

  while (true) {
    const cycleStartedAt = Date.now();
    console.log("[monitor] cycle start", { at: new Date(cycleStartedAt).toISOString() });

    try {
      const candidates = await fetchMarketCandidates();
      for (const token of candidates) {
        const scoreResult = scoreToken(token);
        const enriched = {
          ...token,
          score: scoreResult.score,
          scoreVersion: scoreResult.version,
          scoreExplanation: scoreResult.explanation,
          factors: scoreResult.factors,
          updatedAt: new Date()
        };

        await upsertTokenSnapshot(enriched);
        const payload = buildAlertPayload(enriched, scoreResult);
        await dispatchAlertsForToken(bot, enriched, payload);
      }
      console.log("[monitor] cycle success", { candidates: candidates.length });
    } catch (err) {
      console.error("[monitor] cycle failure", { error: safeErr(err) });
    }

    if (Date.now() - lastMemLog > 60000) {
      const m = process.memoryUsage();
      console.log("[mem]", { rssMB: Math.round(m.rss / 1e6), heapUsedMB: Math.round(m.heapUsed / 1e6) });
      lastMemLog = Date.now();
    }

    const elapsed = Date.now() - cycleStartedAt;
    const waitMs = Math.max(1000, cfg.POLL_INTERVAL_MS - elapsed);
    await sleep(waitMs);
  }
}
