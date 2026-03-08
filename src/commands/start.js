import { ensureUser } from "../services/users.js";
import { getUserSettings } from "../services/settingsStore.js";

export default function register(bot) {
  bot.command("start", async (ctx) => {
    await ensureUser(ctx.from);
    const settings = await getUserSettings(ctx.from?.id);
    const text = [
      "ScoutChef watches new token pairs and trending tokens, scores them from 0 to 100, and sends alerts when they match your settings.",
      "Commands: /watchlist, /settings, /alerts, /score, /risk, /help.",
      `Your current default threshold is ${settings.alertThreshold}. Alerts are ${settings.alertsEnabled ? "on" : "off"}.`,
      "Alerts are filtered by your chains and preferences, and all data is informational only, not financial advice.",
      "Start by checking /settings to tune chains, threshold, and alert type."
    ].join("\n\n");

    await ctx.reply(text);
  });
}
