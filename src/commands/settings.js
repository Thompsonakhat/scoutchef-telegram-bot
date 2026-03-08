import { ensureUser } from "../services/users.js";
import { getUserSettings, updateUserSettings } from "../services/settingsStore.js";

function parseBool(value) {
  const v = String(value || "").toLowerCase();
  if (["on", "true", "1", "yes"].includes(v)) return true;
  if (["off", "false", "0", "no"].includes(v)) return false;
  return null;
}

export default function register(bot) {
  bot.command("settings", async (ctx) => {
    await ensureUser(ctx.from);
    const input = String(ctx.match || "").trim();
    const [field, ...rest] = input.split(/\s+/).filter(Boolean);
    const value = rest.join(" ").trim();
    const userId = ctx.from?.id;

    if (!field) {
      const settings = await getUserSettings(userId);
      await ctx.reply([
        "Current settings:",
        `Chains: ${settings.chains.join(", ")}`,
        `Threshold: ${settings.alertThreshold}`,
        `Alerts: ${settings.alertsEnabled ? "on" : "off"}`,
        `New pairs: ${settings.monitorNewPairs ? "on" : "off"}`,
        `Trending: ${settings.monitorTrending ? "on" : "off"}`,
        `Cadence: ${settings.cadenceMinutes}m`,
        `Digest: ${settings.digestStyle}`
      ].join("\n"));
      return;
    }

    if (field.toLowerCase() === "threshold") {
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        await ctx.reply("Threshold must be a number from 0 to 100.");
        return;
      }
      await updateUserSettings(userId, { alertThreshold: Math.round(num) });
      await ctx.reply(`Threshold updated to ${Math.round(num)}.`);
      return;
    }

    if (field.toLowerCase() === "chains") {
      const chains = value.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
      if (!chains.length) {
        await ctx.reply("Provide a comma-separated list like /settings chains ethereum,base,solana");
        return;
      }
      await updateUserSettings(userId, { chains });
      await ctx.reply(`Chains updated: ${chains.join(", ")}`);
      return;
    }

    if (field.toLowerCase() === "newpairs") {
      const parsed = parseBool(value);
      if (parsed === null) {
        await ctx.reply("Use /settings newpairs on or /settings newpairs off");
        return;
      }
      await updateUserSettings(userId, { monitorNewPairs: parsed });
      await ctx.reply(`New pair monitoring ${parsed ? "enabled" : "disabled"}.`);
      return;
    }

    if (field.toLowerCase() === "trending") {
      const parsed = parseBool(value);
      if (parsed === null) {
        await ctx.reply("Use /settings trending on or /settings trending off");
        return;
      }
      await updateUserSettings(userId, { monitorTrending: parsed });
      await ctx.reply(`Trending monitoring ${parsed ? "enabled" : "disabled"}.`);
      return;
    }

    if (field.toLowerCase() === "cadence") {
      const minutes = Number(String(value).replace(/m$/i, ""));
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 5) {
        await ctx.reply("Cadence must be between 1m and 5m.");
        return;
      }
      await updateUserSettings(userId, { cadenceMinutes: minutes });
      await ctx.reply(`Cadence preference updated to ${minutes}m.`);
      return;
    }

    if (field.toLowerCase() === "digest") {
      const digestStyle = ["instant", "compact"].includes(value.toLowerCase()) ? value.toLowerCase() : "compact";
      await updateUserSettings(userId, { digestStyle });
      await ctx.reply(`Digest style updated to ${digestStyle}.`);
      return;
    }

    await ctx.reply("Use /settings, /settings threshold <0-100>, /settings chains <a,b>, /settings newpairs on|off, /settings trending on|off, /settings cadence 1m-5m, or /settings digest instant|compact.");
  });
}
