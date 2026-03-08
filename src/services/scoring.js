const SCORE_VERSION = 1;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeBand(value, low, high) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= high) return 20;
  if (value <= low) return 4;
  return Math.round(((value - low) / (high - low)) * 16 + 4);
}

export function scoreToken(token) {
  const liquidityScore = normalizeBand(Number(token.liquidityUsd || 0), 5000, 250000);
  const volumeScore = normalizeBand(Number(token.volume24hUsd || 0), 10000, 500000);
  const holderScore = normalizeBand(Number(token.holders || 0), 50, 2000);
  const ageBase = Number(token.ageMinutes || 0);
  const ageScore = ageBase <= 0 ? 6 : ageBase < 30 ? 10 : ageBase < 240 ? 16 : ageBase < 1440 ? 18 : 12;
  const momentumValue = Number(token.momentumPct || 0);
  const momentumScore = clamp(Math.round((momentumValue + 20) / 3), 0, 20);

  const factors = [
    { label: "Liquidity", score: clamp(liquidityScore, 0, 20) },
    { label: "Volume", score: clamp(volumeScore, 0, 20) },
    { label: "Holders", score: clamp(holderScore, 0, 20) },
    { label: "Age", score: clamp(ageScore, 0, 20) },
    { label: "Momentum", score: clamp(momentumScore, 0, 20) }
  ];

  let score = factors.reduce((sum, factor) => sum + factor.score, 0);
  if (!token.contractAddress) score -= 8;
  if ((token.liquidityUsd || 0) < 3000) score -= 10;
  if ((token.volume24hUsd || 0) < 5000) score -= 6;
  score = clamp(Math.round(score), 0, 100);

  const positives = [];
  const concerns = [];
  if (liquidityScore >= 14) positives.push("healthy liquidity"); else concerns.push("thin liquidity");
  if (volumeScore >= 14) positives.push("strong recent volume"); else concerns.push("soft trading volume");
  if (holderScore >= 12) positives.push("holder base is building"); else concerns.push("holder count is still light");
  if (momentumScore >= 14) positives.push("positive momentum");
  if (ageScore <= 10) concerns.push("very new market history");

  const explanation = positives.length && concerns.length
    ? `${positives.slice(0, 2).join(" and ")} helped, but ${concerns.slice(0, 2).join(" and ")} kept the score in check.`
    : positives.length
      ? `${positives.slice(0, 2).join(" and ")} pushed the score higher.`
      : `${concerns.slice(0, 2).join(" and ")} reduced confidence in the token.`;

  return {
    version: SCORE_VERSION,
    score,
    factors,
    explanation
  };
}
