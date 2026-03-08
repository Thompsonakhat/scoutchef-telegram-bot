import { fetchTokenMetrics } from "./marketData.js";
import { scoreToken } from "./scoring.js";
import { getRiskSummary } from "./risk.js";
import { upsertTokenSnapshot } from "./tokenStore.js";
import { summarizeScoreText } from "../lib/ai.js";

export async function analyzeToken(identifier, { includeRisk = false, userId = "" } = {}) {
  const token = await fetchTokenMetrics(identifier);
  if (!token) {
    return { token: null, scoreResult: null, risk: null };
  }

  const scoreResult = scoreToken(token);
  const scoreCommentary = await summarizeScoreText(
    `Token ${token.name || token.symbol || token.contractAddress} on ${token.chain} scored ${scoreResult.score}. Explanation: ${scoreResult.explanation}`,
    { token: token.contractAddress || token.symbol || identifier, userId }
  );

  const enriched = {
    ...token,
    score: scoreResult.score,
    scoreVersion: scoreResult.version,
    scoreExplanation: scoreCommentary || scoreResult.explanation,
    factors: scoreResult.factors
  };

  await upsertTokenSnapshot(enriched);
  const risk = includeRisk ? await getRiskSummary(enriched) : null;

  return {
    token: enriched,
    scoreResult: { ...scoreResult, explanation: enriched.scoreExplanation || scoreResult.explanation },
    risk
  };
}
