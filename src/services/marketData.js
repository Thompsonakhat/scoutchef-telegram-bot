import { cfg } from "../lib/config.js";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function toNum(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function normalizeDexPair(pair, alertKind) {
  const chain = String(pair?.chainId || pair?.chain || "unknown").toLowerCase();
  const contractAddress = pair?.baseToken?.address || pair?.tokenAddress || "";
  return {
    alertKind,
    chain,
    contractAddress,
    contractAddressLower: String(contractAddress || "").toLowerCase(),
    pairAddress: pair?.pairAddress || "",
    symbol: pair?.baseToken?.symbol || pair?.symbol || "",
    symbolLower: String(pair?.baseToken?.symbol || pair?.symbol || "").toLowerCase(),
    name: pair?.baseToken?.name || pair?.name || "",
    nameLower: String(pair?.baseToken?.name || pair?.name || "").toLowerCase(),
    liquidityUsd: toNum(pair?.liquidity?.usd || pair?.liquidityUsd),
    volume24hUsd: toNum(pair?.volume?.h24 || pair?.volume24hUsd),
    priceUsd: toNum(pair?.priceUsd),
    holders: toNum(pair?.holders || pair?.holderCount),
    fdv: toNum(pair?.fdv),
    ageMinutes: estimateAgeMinutes(pair?.pairCreatedAt || pair?.createdAt),
    momentumPct: toNum(pair?.priceChange?.h24 || pair?.momentumPct),
    source: pair?.dexId || pair?.source || "market",
    url: pair?.url || "",
    discoveredAt: new Date()
  };
}

function estimateAgeMinutes(value) {
  if (!value) return 0;
  const ts = Number(value);
  if (!Number.isFinite(ts)) return 0;
  const ms = ts > 1e12 ? ts : ts * 1000;
  return Math.max(0, Math.round((Date.now() - ms) / 60000));
}

async function fetchJson(url, feature) {
  console.log("[market] call start", { feature, url });
  const response = await fetch(url, { headers: { accept: "application/json" } });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(safeErr({ response: { data: json }, message: `HTTP ${response.status}` }));
  }
  console.log("[market] call success", { feature, count: Array.isArray(json?.pairs) ? json.pairs.length : Array.isArray(json?.tokens) ? json.tokens.length : 0 });
  return json;
}

async function fetchTrendingTokens() {
  const base = cfg.DEXSCREENER_API_BASE;
  if (!base) return [];
  try {
    const json = await fetchJson(`${base}/search?q=trending`, "trending");
    const pairs = Array.isArray(json?.pairs) ? json.pairs.slice(0, 15) : [];
    return pairs.map((pair) => normalizeDexPair(pair, "trending"));
  } catch (err) {
    console.error("[market] call failure", { feature: "trending", error: safeErr(err) });
    return [];
  }
}

async function fetchNewPairs() {
  const base = cfg.DEXSCREENER_API_BASE;
  if (!base) return [];
  try {
    const seeds = ["new", "launch", "fresh"];
    const all = [];
    for (const seed of seeds) {
      const json = await fetchJson(`${base}/search?q=${encodeURIComponent(seed)}`, `new_pairs_${seed}`);
      const pairs = Array.isArray(json?.pairs) ? json.pairs.slice(0, 10) : [];
      all.push(...pairs.map((pair) => normalizeDexPair(pair, "new_pair")));
    }
    return all;
  } catch (err) {
    console.error("[market] call failure", { feature: "new_pairs", error: safeErr(err) });
    return [];
  }
}

export async function fetchTokenMetrics(identifier) {
  const query = String(identifier || "").trim();
  if (!query) return null;

  const base = cfg.DEXSCREENER_API_BASE;
  try {
    const json = await fetchJson(`${base}/search?q=${encodeURIComponent(query)}`, "token_metrics");
    const pair = Array.isArray(json?.pairs) ? json.pairs[0] : null;
    return pair ? normalizeDexPair(pair, "lookup") : null;
  } catch (err) {
    console.error("[market] call failure", { feature: "token_metrics", error: safeErr(err) });
    return null;
  }
}

export async function fetchMarketCandidates() {
  const [newPairs, trending] = await Promise.all([fetchNewPairs(), fetchTrendingTokens()]);
  const map = new Map();
  for (const token of [...newPairs, ...trending]) {
    if (!token.contractAddress && !token.symbol) continue;
    const key = `${token.chain}:${String(token.contractAddress || token.symbol).toLowerCase()}`;
    if (!map.has(key)) {
      map.set(key, token);
    } else if (token.alertKind === "trending") {
      map.set(key, { ...map.get(key), ...token, alertKind: map.get(key).alertKind === "new_pair" ? "new_pair" : "trending" });
    }
  }
  return [...map.values()];
}
