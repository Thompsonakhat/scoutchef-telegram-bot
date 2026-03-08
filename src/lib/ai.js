import { cfg } from "./config.js";
import { BOT_PROFILE } from "./botProfile.js";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function trimSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

export async function aiChat(config, input, opts = {}) {
  const endpoint = trimSlash(config?.COOKMYBOTS_AI_ENDPOINT || cfg.COOKMYBOTS_AI_ENDPOINT);
  const key = String(config?.COOKMYBOTS_AI_KEY || cfg.COOKMYBOTS_AI_KEY || "");

  if (!endpoint || !key) {
    return { ok: false, status: 412, error: "AI_NOT_CONFIGURED", json: null };
  }

  const body = input && Array.isArray(input.messages)
    ? {
        messages: [
          { role: "system", content: BOT_PROFILE },
          ...input.messages.filter(Boolean)
        ],
        meta: input.meta || undefined,
        model: input.model || undefined
      }
    : {
        messages: [
          { role: "system", content: BOT_PROFILE },
          { role: "user", content: String(input || "") }
        ],
        meta: opts.meta || undefined,
        model: opts.model || undefined
      };

  console.log("[ai] chat start", { feature: body.meta?.feature || "chat", endpointSet: !!endpoint, keySet: !!key });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Number(opts.timeoutMs || config?.AI_TIMEOUT_MS || cfg.AI_TIMEOUT_MS || 600000));

  try {
    const response = await fetch(`${endpoint}/chat`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    const json = await response.json().catch(() => null);
    if (!response.ok) {
      console.error("[ai] chat failure", { feature: body.meta?.feature || "chat", status: response.status, error: safeErr({ response: { data: json } }) });
      return { ok: false, status: response.status, error: safeErr({ response: { data: json } }), json };
    }

    console.log("[ai] chat success", { feature: body.meta?.feature || "chat", status: response.status });
    return { ok: true, status: response.status, json };
  } catch (err) {
    console.error("[ai] chat failure", { feature: body.meta?.feature || "chat", error: safeErr(err) });
    return { ok: false, status: 0, error: safeErr(err), json: null };
  } finally {
    clearTimeout(timeout);
  }
}

export async function summarizeRiskText(prompt, meta = {}) {
  const res = await aiChat(cfg, {
    messages: [
      { role: "system", content: "Write a short, cautious token risk summary with uncertainty language and no hype." },
      { role: "user", content: String(prompt || "") }
    ],
    meta: { platform: "telegram", feature: "risk_summary", ...meta }
  }, { timeoutMs: cfg.AI_TIMEOUT_MS, retries: cfg.AI_MAX_RETRIES });

  return res?.json?.output?.content || "Risk context is limited right now. Treat this token as high uncertainty and do your own research.";
}

export async function summarizeScoreText(prompt, meta = {}) {
  const res = await aiChat(cfg, {
    messages: [
      { role: "system", content: "Summarize token score drivers in 2 short sentences. Be factual and concise." },
      { role: "user", content: String(prompt || "") }
    ],
    meta: { platform: "telegram", feature: "score_summary", ...meta }
  }, { timeoutMs: cfg.AI_TIMEOUT_MS, retries: cfg.AI_MAX_RETRIES });

  return res?.json?.output?.content || "The score reflects currently available liquidity, volume, holder, age, and momentum signals.";
}
