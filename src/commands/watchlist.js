import { ensureUser } from "../services/users.js";
import { addWatchItem, getWatchlist, removeWatchItem } from "../services/watchlistStore.js";

export default function register(bot) {
  bot.command("watchlist", async (ctx) => {
    await ensureUser(ctx.from);
    const input = String(ctx.match || "").trim();
    const [action, ...rest] = input.split(/\s+/).filter(Boolean);
    const value = rest.join(" ").trim();
    const userId = ctx.from?.id;

    if (!action) {
      const items = await getWatchlist(userId);
      if (!items.length) {
        await ctx.reply("Your watchlist is empty. Use /watchlist add <token> to track a symbol or contract.");
        return;
      }

      const text = ["Your watchlist:", ...items.map((item, index) => `${index + 1}. ${item.token}`)].join("\n");
      await ctx.reply(text);
      return;
    }

    if (action.toLowerCase() === "add") {
      if (!value) {
        await ctx.reply("Send /watchlist add <token> to add a symbol or contract.");
        return;
      }
      const result = await addWatchItem(userId, value);
      await ctx.reply(result.added ? `Added ${result.token} to your watchlist.` : `${result.token} is already on your watchlist.`);
      return;
    }

    if (action.toLowerCase() === "remove") {
      if (!value) {
        await ctx.reply("Send /watchlist remove <token> to remove a symbol or contract.");
        return;
      }
      const removed = await removeWatchItem(userId, value);
      await ctx.reply(removed ? `Removed ${value} from your watchlist.` : `${value} was not found in your watchlist.`);
      return;
    }

    await ctx.reply("Use /watchlist, /watchlist add <token>, or /watchlist remove <token>.");
  });
}
