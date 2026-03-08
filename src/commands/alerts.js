import { ensureUser } from "../services/users.js";
import { getUserSettings, updateUserSettings } from "../services/settingsStore.js";

export default function register(bot) {
  bot.command("alerts", async (ctx) => {
    await ensureUser(ctx.from);
    const input = String(ctx.match || "").trim().toLowerCase();
    const userId = ctx.from?.id;

    if (input === "on") {
      await updateUserSettings(userId, { alertsEnabled: true });
      await ctx.reply("Alerts enabled.");
      return;
    }

    if (input === "off") {
      await updateUserSettings(userId, { alertsEnabled: false });
      await ctx.reply("Alerts disabled.");
      return;
    }

    const settings = await getUserSettings(userId);
    await ctx.reply([
      "Alert configuration:",
      `Alerts: ${settings.alertsEnabled ? "on" : "off"}`,
      `Threshold: ${settings.alertThreshold}`,
      `Chains: ${settings.chains.join(", ")}`,
      `New pairs: ${settings.monitorNewPairs ? "on" : "off"}`,
      `Trending: ${settings.monitorTrending ? "on" : "off"}`,
      `Cadence: ${settings.cadenceMinutes}m`,
      `Digest: ${settings.digestStyle}`
    ].join("\n"));
  });
}
