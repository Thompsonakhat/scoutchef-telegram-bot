ScoutChef is a Telegram bot that watches newly created token pairs and trending tokens, scores them from 0 to 100, and alerts users when tokens meet their configured criteria.

Public commands:

1) /start
What it does: Introduces ScoutChef, explains what it monitors, summarizes commands, and explains how alerts work.
Arguments: none

2) /help
What it does: Shows the help menu, examples, and a reminder that token data is informational and not financial advice.
Arguments: none

3) /watchlist
What it does: View, add, or remove token contracts or symbols from your watchlist.
Arguments:
- none to view
- add <token>
- remove <token>
Examples:
- /watchlist
- /watchlist add PEPE
- /watchlist remove 0xabc123

4) /settings
What it does: Configure chains, alert threshold, whether to monitor new pairs and trending tokens, and preferred cadence or digest style.
Arguments:
- none to view current settings
- threshold <0-100>
- chains <comma separated list>
- newpairs on|off
- trending on|off
- cadence 1m|2m|3m|4m|5m
- digest instant|compact
Examples:
- /settings
- /settings threshold 80
- /settings chains ethereum,base

5) /alerts
What it does: Enable or disable alerts and review current alert configuration.
Arguments:
- none to review
- on
- off
Examples:
- /alerts
- /alerts on

6) /score
What it does: Fetch token metrics, calculate a score from 0 to 100, and return a breakdown of the main factors.
Arguments:
- <token identifier>
Examples:
- /score PEPE
- /score 0x6982508145454Ce325dDbE47a25d4ec3d2311933

7) /risk
What it does: Fetch a concise risk summary with notable warnings and a disclaimer.
Arguments:
- <token identifier>
Examples:
- /risk PEPE
- /risk 0x6982508145454Ce325dDbE47a25d4ec3d2311933

8) /reset
What it does: Clears the bot's saved long-term chat memory for your user.
Arguments: none

Environment variables:

1) TELEGRAM_BOT_TOKEN
Used for: Telegram bot authentication
Required: yes

2) MONGODB_URI
Used for: Persistent storage for users, settings, watchlists, alert history, and memory
Required: no

3) COOKMYBOTS_AI_ENDPOINT
Used for: Base URL for CookMyBots AI chat summaries
Required: no

4) COOKMYBOTS_AI_KEY
Used for: Authorization key for CookMyBots AI Gateway
Required: no

5) AI_TIMEOUT_MS
Used for: Timeout for AI calls
Required: no
Default: 600000

6) AI_MAX_RETRIES
Used for: Retry count for AI calls
Required: no
Default: 2

7) CONCURRENCY
Used for: Reserved concurrency cap setting
Required: no
Default: 20

8) POLL_INTERVAL_MS
Used for: Polling interval for token monitoring
Required: no
Default: 180000

9) DEFAULT_ALERT_THRESHOLD
Used for: Default score threshold for new users
Required: no
Default: 70

10) DEFAULT_CHAINS
Used for: Default monitored chains when a user has not customized settings
Required: no
Default: ethereum,solana,base,bsc

11) DEFAULT_MONITOR_NEW_PAIRS
Used for: Default setting for new pair alerts
Required: no
Default: 1

12) DEFAULT_MONITOR_TRENDING
Used for: Default setting for trending token alerts
Required: no
Default: 1

13) DEFAULT_ALERTS_ENABLED
Used for: Default setting for alerts enabled state
Required: no
Default: 1

14) ALERT_COOLDOWN_MINUTES
Used for: Duplicate alert cooldown window
Required: no
Default: 180

15) DEXSCREENER_API_BASE
Used for: Market data discovery base URL
Required: no
Default: https://api.dexscreener.com/latest/dex

16) TOKEN_METRICS_API_BASE
Used for: Optional extra token metrics source
Required: no

17) RISK_API_URL
Used for: Optional external risk summary service
Required: no

18) RISK_API_KEY
Used for: Optional external risk service auth key
Required: no

Setup and run:

1) Install dependencies with npm install
2) Copy .env.sample to .env
3) Set TELEGRAM_BOT_TOKEN
4) Optionally set MONGODB_URI and AI keys
5) Start with npm run dev or npm start
