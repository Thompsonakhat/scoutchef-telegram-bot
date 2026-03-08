function toBool(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

function clamp(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

const defaultChains = String(process.env.DEFAULT_CHAINS || "ethereum,solana,base,bsc").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  MONGODB_URI: process.env.MONGODB_URI || "",
  COOKMYBOTS_AI_ENDPOINT: process.env.COOKMYBOTS_AI_ENDPOINT || "https://api.cookmybots.com/api/ai",
  COOKMYBOTS_AI_KEY: process.env.COOKMYBOTS_AI_KEY || "",
  AI_TIMEOUT_MS: Number(process.env.AI_TIMEOUT_MS || 600000),
  AI_MAX_RETRIES: Number(process.env.AI_MAX_RETRIES || 2),
  CONCURRENCY: Number(process.env.CONCURRENCY || 20),
  POLL_INTERVAL_MS: clamp(process.env.POLL_INTERVAL_MS || 180000, 60000, 300000, 180000),
  DEFAULT_ALERT_THRESHOLD: clamp(process.env.DEFAULT_ALERT_THRESHOLD || 70, 0, 100, 70),
  DEFAULT_CHAINS: defaultChains.length ? defaultChains : ["ethereum", "solana", "base", "bsc"],
  DEFAULT_MONITOR_NEW_PAIRS: toBool(process.env.DEFAULT_MONITOR_NEW_PAIRS, true),
  DEFAULT_MONITOR_TRENDING: toBool(process.env.DEFAULT_MONITOR_TRENDING, true),
  DEFAULT_ALERTS_ENABLED: toBool(process.env.DEFAULT_ALERTS_ENABLED, true),
  ALERT_COOLDOWN_MINUTES: clamp(process.env.ALERT_COOLDOWN_MINUTES || 180, 1, 1440, 180),
  DEXSCREENER_API_BASE: process.env.DEXSCREENER_API_BASE || "https://api.dexscreener.com/latest/dex",
  TOKEN_METRICS_API_BASE: process.env.TOKEN_METRICS_API_BASE || "",
  RISK_API_URL: process.env.RISK_API_URL || "",
  RISK_API_KEY: process.env.RISK_API_KEY || ""
};
