import { analyzeToken } from "../services/tokenAnalysis.js";

export default function register(bot) {
  bot.command("score", async (ctx) => {
    const token = String(ctx.match || "").trim();
    if (!token) {
      await ctx.reply("Send /score <token symbol or contract>.");
      return;
    }

    await ctx.reply("Scoring token. This may take a moment.");
    const analysis = await analyzeToken(token, { includeRisk: false, userId: ctx.from?.id });

    if (!analysis.token) {
      await ctx.reply("I could not find enough token data to score that identifier right now.");
      return;
    }

    const factors = analysis.scoreResult.factors.slice(0, 4).map((item) => `${item.label}: ${item.score}/20`).join("\n");
    const text = [
      `${analysis.token.name || analysis.token.symbol || token} on ${analysis.token.chain}`,
      `Score: ${analysis.scoreResult.score}/100`,
      `Why: ${analysis.scoreResult.explanation}`,
      `Liquidity: ${analysis.token.liquidityUsd ? `$${Math.round(analysis.token.liquidityUsd).toLocaleString()}` : "n/a"}`,
      `Volume 24h: ${analysis.token.volume24hUsd ? `$${Math.round(analysis.token.volume24hUsd).toLocaleString()}` : "n/a"}`,
      `Holders: ${analysis.token.holders || "n/a"}`,
      `Factors:\n${factors}`,
      `Contract: ${analysis.token.contractAddress || "n/a"}`
    ].join("\n\n");

    await ctx.reply(text, { disable_web_page_preview: true });
  });
}
