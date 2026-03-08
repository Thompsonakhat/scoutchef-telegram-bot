import { cfg } from "../lib/config.js";
import { addTurn, getRecentTurns } from "../lib/memory.js";
import { BOT_PROFILE } from "../lib/botProfile.js";
import { aiChat } from "../lib/ai.js";

const perChatLocks = new Map();
let globalInflight = 0;
const GLOBAL_CAP = 1;

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

function shouldHandleGroupMessage(ctx, raw) {
  const chatType = ctx.chat?.type || "private";
  if (chatType === "private") return true;

  const botUsername = (ctx.me?.username || ctx.botInfo?.username || "").toLowerCase();
  const replyTo = ctx.message?.reply_to_message;
  const isReplyToBot = !!replyTo?.from?.is_bot && String(replyTo?.from?.username || "").toLowerCase() === botUsername;
  const entities = Array.isArray(ctx.message?.entities) ? ctx.message.entities : [];
  const isMentioned = !!botUsername && entities.some((entity) => entity?.type === "mention" && raw.slice(entity.offset, entity.offset + entity.length).toLowerCase() === `@${botUsername}`);
  return isMentioned || isReplyToBot;
}

export function registerAgent(bot) {
  bot.on("message:text", async (ctx, next) => {
    const raw = String(ctx.message?.text || "").trim();
    if (!raw) return next();
    if (raw.startsWith("/")) return next();
    if (!shouldHandleGroupMessage(ctx, raw)) return next();

    const chatId = String(ctx.chat?.id || ctx.from?.id || "unknown");
    if (perChatLocks.get(chatId)) {
      await ctx.reply("I’m working on your last request. Please wait a moment.");
      return;
    }

    if (globalInflight >= GLOBAL_CAP) {
      await ctx.reply("Busy right now. Try again in a moment.");
      return;
    }

    let text = raw;
    const username = ctx.me?.username || ctx.botInfo?.username || "";
    if (username) {
      const re = new RegExp(`@${username}\\b`, "ig");
      text = text.replace(re, "").trim();
    }

    if (!text) {
      await ctx.reply("Ask me about ScoutChef commands or token monitoring settings.");
      return;
    }

    const lockKey = chatId;
    perChatLocks.set(lockKey, true);
    globalInflight += 1;

    try {
      await addTurn({
        mongoUri: cfg.MONGODB_URI,
        platform: "telegram",
        userId: ctx.from?.id,
        chatId: ctx.chat?.id,
        role: "user",
        text
      });

      const history = await getRecentTurns({
        mongoUri: cfg.MONGODB_URI,
        platform: "telegram",
        userId: ctx.from?.id,
        chatId: ctx.chat?.id,
        limit: 10
      });

      const messages = [
        { role: "system", content: BOT_PROFILE },
        ...history.map((item) => ({ role: item.role === "assistant" ? "assistant" : "user", content: String(item.text || "").slice(0, 1500) })),
        { role: "user", content: text }
      ];

      const res = await aiChat(cfg, { messages, meta: { platform: "telegram", feature: "self_help" } }, { retries: cfg.AI_MAX_RETRIES, timeoutMs: cfg.AI_TIMEOUT_MS });
      const reply = res?.json?.output?.content || "I can help with ScoutChef commands and settings. Try /help.";

      await addTurn({
        mongoUri: cfg.MONGODB_URI,
        platform: "telegram",
        userId: ctx.from?.id,
        chatId: ctx.chat?.id,
        role: "assistant",
        text: reply
      });

      await ctx.reply(reply);
    } catch (err) {
      console.error("[agent] failure", { error: safeErr(err) });
      await ctx.reply("I can help with ScoutChef usage. Try /help.");
    } finally {
      perChatLocks.delete(lockKey);
      globalInflight = Math.max(0, globalInflight - 1);
    }
  });
}
