import "dotenv/config";
import { run, sequentialize } from "@grammyjs/runner";

function safeErr(err) {
  return err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err);
}

process.on("unhandledRejection", (err) => {
  console.error("[process] unhandledRejection", { error: safeErr(err) });
  process.exit(1);
});

process.on("uncaughtException", (err) => {
  console.error("[process] uncaughtException", { error: safeErr(err) });
  process.exit(1);
});

async function boot() {
  try {
    console.log("[boot] start");

    const [{ cfg }, { connectDb }, { createBot }, { registerCommands }, { registerAgent }, { startMonitorLoop }] = await Promise.all([
      import("./lib/config.js"),
      import("./lib/db.js"),
      import("./bot.js"),
      import("./commands/loader.js"),
      import("./features/agent.js"),
      import("./features/monitor.js")
    ]);

    console.log("[boot] config", {
      telegramTokenSet: !!cfg.TELEGRAM_BOT_TOKEN,
      mongoUriSet: !!cfg.MONGODB_URI,
      aiEndpointSet: !!cfg.COOKMYBOTS_AI_ENDPOINT,
      aiKeySet: !!cfg.COOKMYBOTS_AI_KEY,
      riskApiSet: !!cfg.RISK_API_URL,
      pollingIntervalMs: cfg.POLL_INTERVAL_MS
    });

    if (!cfg.TELEGRAM_BOT_TOKEN) {
      console.error("TELEGRAM_BOT_TOKEN is required. Add it to your environment or .env and redeploy.");
      process.exit(1);
    }

    await connectDb();

    const bot = createBot(cfg.TELEGRAM_BOT_TOKEN);

    bot.catch((err) => {
      console.error("[telegram] bot.catch", { error: safeErr(err?.error || err) });
    });

    bot.use(sequentialize((ctx) => String(ctx.chat?.id || ctx.from?.id || "global")));

    await registerCommands(bot);
    registerAgent(bot);

    try {
      await bot.init();
    } catch (err) {
      console.warn("[boot] bot.init failed", { error: safeErr(err) });
    }

    try {
      await bot.api.setMyCommands([
        { command: "start", description: "Welcome and overview" },
        { command: "help", description: "Show command help" },
        { command: "watchlist", description: "View or edit your watchlist" },
        { command: "settings", description: "Change alert preferences" },
        { command: "alerts", description: "Enable or disable alerts" },
        { command: "score", description: "Score a token" },
        { command: "risk", description: "Show token risk summary" },
        { command: "reset", description: "Clear saved chat memory" }
      ]);
    } catch (err) {
      console.warn("[boot] setMyCommands failed", { error: safeErr(err) });
    }

    let runner = null;
    let restarting = false;
    let backoffMs = 2000;

    const startPolling = async () => {
      if (restarting) return;
      restarting = true;

      try {
        if (runner) {
          runner.stop();
          runner = null;
          await new Promise((resolve) => setTimeout(resolve, 500));
        }

        console.log("[polling] preparing");
        await bot.api.deleteWebhook({ drop_pending_updates: true });
        console.log("[polling] webhook cleared");

        runner = run(bot, { runner: { fetch: { allowed_updates: ["message", "callback_query"] } }, sink: { concurrency: 1 } });
        console.log("[polling] started", { concurrency: 1 });
        backoffMs = 2000;
      } catch (err) {
        const message = safeErr(err);
        const isConflict = String(message).includes("409") || String(message).toLowerCase().includes("conflict");
        console.error("[polling] failed", { error: message, isConflict, backoffMs });
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        backoffMs = Math.min(backoffMs === 2000 ? 5000 : backoffMs * 2, 20000);
        restarting = false;
        return startPolling();
      }

      restarting = false;
    };

    await startPolling();
    startMonitorLoop(bot).catch((err) => {
      console.error("[monitor] fatal start failure", { error: safeErr(err) });
    });
  } catch (err) {
    console.error("[boot] error", { error: safeErr(err), code: err?.code || "" });
    if (err?.code === "ERR_MODULE_NOT_FOUND") {
      console.error("Check that all relative imports use .js extensions and every imported file exists.");
    }
    process.exit(1);
  }
}

boot();
