# ScoutChef Bot

ScoutChef is a Telegram bot that monitors newly created token pairs and trending tokens, scores them from 0 to 100, and sends alerts to users whose settings match the opportunity.

## Features

- Telegram bot built with grammY
- Recurring market polling every 1 to 5 minutes
- Alerts for new pairs and trending tokens
- User-specific settings for chains, thresholds, and alert toggles
- Watchlist management with MongoDB persistence and in-memory fallback
- Deterministic token scoring based on liquidity, volume, holders, age, and momentum
- On-demand `/score` and `/risk` analysis
- CookMyBots AI Gateway used only for concise textual summaries
- MongoDB long-term memory with in-memory fallback if unavailable
- Render-friendly long polling with restart safety and debug logs

## Architecture

- `src/index.js` bootstraps config, MongoDB, Telegram polling, and the monitoring loop
- `src/bot.js` creates the grammY bot, registers commands, and installs handlers
- `src/commands/*` contains Telegram command modules
- `src/features/monitor.js` runs the recurring token discovery loop
- `src/services/*` contains market, scoring, risk, alerting, and state services
- `src/lib/*` contains config, db, AI, logging, and utility helpers

## Setup

### Prerequisites

- Node.js 18+
- Telegram bot token from BotFather
- Optional MongoDB connection string
- Optional CookMyBots AI Gateway credentials for richer summaries
- Optional risk API credentials if you connect an external risk provider

### Install

bash
npm install


### Configure

Copy `.env.sample` to `.env` and fill in values.

Required:

- `TELEGRAM_BOT_TOKEN`: Telegram bot token

Optional but recommended:

- `MONGODB_URI`: MongoDB connection string for persistence
- `COOKMYBOTS_AI_ENDPOINT`: CookMyBots AI base URL
- `COOKMYBOTS_AI_KEY`: CookMyBots AI key
- `POLL_INTERVAL_MS`: polling interval in milliseconds, clamped between 1 and 5 minutes
- `DEFAULT_ALERT_THRESHOLD`: fallback score threshold for new users
- `DEFAULT_CHAINS`: comma-separated default chains
- `RISK_API_URL`: external risk service URL
- `RISK_API_KEY`: external risk service key

### Run

bash
npm run dev


### Build

bash
npm run build


### Start

bash
npm start


## Commands

- `/start`
  - Introduces ScoutChef and explains alerts
  - Example: `/start`
- `/help`
  - Shows commands and examples
  - Example: `/help`
- `/watchlist`
  - View, add, or remove tracked tokens
  - Examples:
    - `/watchlist`
    - `/watchlist add PEPE`
    - `/watchlist remove 0xabc123...`
- `/settings`
  - Configure chains, threshold, sources, and digest mode
  - Examples:
    - `/settings`
    - `/settings threshold 75`
    - `/settings chains ethereum,base,solana`
    - `/settings newpairs on`
    - `/settings trending off`
    - `/settings cadence 5m`
- `/alerts`
  - Enable, disable, or inspect alert settings
  - Examples:
    - `/alerts`
    - `/alerts on`
    - `/alerts off`
- `/score`
  - Score a token using configured token data services
  - Examples:
    - `/score PEPE`
    - `/score 0x6982508145454Ce325dDbE47a25d4ec3d2311933`
- `/risk`
  - Return a concise risk summary and warnings
  - Examples:
    - `/risk PEPE`
    - `/risk 0x6982508145454Ce325dDbE47a25d4ec3d2311933`
- `/reset`
  - Clears long-term chat memory for the user
  - Example: `/reset`

## Integrations

### Market data

The bot is designed to work with configurable external services.

Default included integration:

- DexScreener-compatible discovery calls for pair search and trending-like snapshots

The services layer normalizes provider responses into a shared token format so scoring and alerts stay consistent.

### AI summaries

ScoutChef uses the CookMyBots AI Gateway only for concise text summaries.

Endpoints used:

- `POST {COOKMYBOTS_AI_ENDPOINT}/chat`

The bot always reads normalized gateway data from `response.output.content` and never from OpenAI-native shapes.

### Risk service

If `RISK_API_URL` is configured, `/risk` will call that endpoint. If not, the bot still works and returns a deterministic fallback risk summary.

## Database

Collections used:

- `users`
- `user_settings`
- `watchlists`
- `alert_history`
- `memory_messages`

Indexes created:

- `users.userId` unique
- `user_settings.userId` unique
- `watchlists.userId`
- `alert_history.userId + tokenKey + alertKind + sentBucket`
- `memory_messages.userId + ts`

Notes:

- MongoDB is optional at runtime. If unavailable, the bot falls back to in-memory storage.
- Upserts never overwrite `createdAt`. Mutable fields are updated with `updatedAt` only.

## Deployment

For Render or similar platforms:

1. Create a single Node.js web service or background service
2. Set `TELEGRAM_BOT_TOKEN`
3. Optionally set `MONGODB_URI` and AI keys
4. Build command: `npm run build`
5. Start command: `npm start`

The bot uses long polling and clears webhooks on startup.

## Troubleshooting

- If startup says `TELEGRAM_BOT_TOKEN` is missing, add it to the environment and redeploy
- If MongoDB fails, the bot logs the DB failure and continues with in-memory fallback
- If no alerts arrive, check `/alerts`, `/settings`, and your score threshold
- If market APIs fail, watch logs for polling cycle failures and source-specific errors
- If AI summaries are missing, confirm `COOKMYBOTS_AI_ENDPOINT` and `COOKMYBOTS_AI_KEY`

## Extending the bot

- Add new commands in `src/commands/`
- Add new data providers in `src/services/marketData.js`
- Adjust score weights in `src/services/scoring.js`
- Modify alert formatting in `src/services/alerts.js`
