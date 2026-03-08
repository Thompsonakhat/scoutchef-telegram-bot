export default function register(bot) {
  bot.command("help", async (ctx) => {
    const text = [
      "ScoutChef commands:",
      "/start - intro and alert overview",
      "/help - this help menu",
      "/watchlist - view, add, or remove tracked tokens",
      "/settings - update chains, threshold, and monitoring options",
      "/alerts - enable, disable, or inspect alerts",
      "/score <token> - score a token with factor breakdown",
      "/risk <token> - concise risk summary",
      "",
      "Examples:",
      "/score PEPE",
      "/risk 0x6982508145454Ce325dDbE47a25d4ec3d2311933",
      "/watchlist add PEPE",
      "/settings threshold 80",
      "",
      "Token data is informational only and not financial advice."
    ].join("\n");

    await ctx.reply(text);
  });
}
