import { analyzeToken } from "../services/tokenAnalysis.js";

export default function register(bot) {
  bot.command("risk", async (ctx) => {
    const token = String(ctx.match || "").trim();
    if (!token) {
      await ctx.reply("Send /risk <token symbol or contract>.");
      return;
    }

    await ctx.reply("Checking risk context. This may take a moment.");
    const analysis = await analyzeToken(token, { includeRisk: true, userId: ctx.from?.id });

    if (!analysis.token) {
      await ctx.reply("I could not find enough token data to produce a risk summary right now.");
      return;
    }

    const text = [
      `${analysis.token.name || analysis.token.symbol || token} risk view`,
      analysis.risk?.summary || "Risk summary is unavailable right now.",
      analysis.risk?.warnings?.length ? `Warnings: ${analysis.risk.warnings.join(", ")}` : "Warnings: none highlighted from current inputs.",
      "This is informational only and not financial advice. Token markets are volatile and uncertain."
    ].join("\n\n");

    await ctx.reply(text, { disable_web_page_preview: true });
  });
}
