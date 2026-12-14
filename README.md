# notifier

Peckboard plugin (WebAssembly component, `peckboard:plugin@1.0.0`) that
forwards lifecycle events to **ntfy**, **Telegram**, **Discord**, and/or a
**generic webhook**.

## Events

The plugin subscribes to five hooks:

| Hook                  | Fires when                                          |
| --------------------- | --------------------------------------------------- |
| `card.step.after`     | A card advances a workflow step                     |
| `session.agent.ended` | An agent run completes or crashes                   |
| `worker.blocked`      | A worker card is auto-paused after repeated crashes |
| `project.paused`      | A project is paused (manually or via crash)         |
| `question.pending`    | A session surfaces a question needing user input    |

## Build

Requires [Node.js](https://nodejs.org) 22 and `peck-plugin` from the
Peckboard plugin SDK at the tag named in `package.json`:

```bash
cargo install --locked --git https://github.com/PeckBoard/peckboard \
  --tag plugin-sdk-v1.0.0-rc.3 peckboard-plugin-tool
npm ci
npm run build       # dist/notifier.wasm (packed and checked)
npm test            # unit tests
```

CI (`.github/workflows/release.yml`) runs the SDK's reusable
`build-plugin.yml` on every push to `component-port` and on `v*` tags; a tag
`v<version>` publishes `notifier.wasm` and its SHA-256 as a release.

## Install

Install `notifier.wasm` from **Settings → Plugins**, then review and accept
the requested access:

| Capability                                        | Why                                                                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `settings`                                        | Read the channel settings below                                                                                                        |
| `secrets`                                         | Read `telegram_bot_token` and `discord_webhook_url`                                                                                    |
| `http`                                            | POST to `api.telegram.org`, `discord.com` / `discordapp.com`, and the ntfy and webhook URLs you set (also on your LAN or this machine) |
| `cards`, `sessions-read`, `questions`, `projects` | Receive the payloads of the five hooks                                                                                                 |

A secret you do not grant is treated as unset: that channel stays silent and
the others still deliver.

## Configuration

Open **Settings → Plugins → notifier → Settings** and fill in at least one
delivery channel.

### ntfy (self-hosted or ntfy.sh)

| Setting           | Description                  | Example                                    |
| ----------------- | ---------------------------- | ------------------------------------------ |
| **ntfy base URL** | Root URL of your ntfy server | `https://ntfy.sh` or `http://192.168.1.10` |
| **ntfy topic**    | Topic to publish to          | `peckboard-alerts`                         |

The plugin POSTs plain-text to `<ntfy_url>/<ntfy_topic>` with a `Title`
header. Works with self-hosted ntfy over the LAN.

### Telegram

| Setting                | Description                                     | Example          |
| ---------------------- | ----------------------------------------------- | ---------------- |
| **Telegram bot token** | Token from [@BotFather](https://t.me/BotFather) | `123456:ABC-…`   |
| **Telegram chat id**   | Chat / channel id to send to                    | `-1001234567890` |

Both fields are required for Telegram delivery. The bot token is stored as a
secret and never echoed by the API.

### Discord

| Setting | Description | Example |
| **Discord webhook URL** | Incoming webhook from Server Settings → Integrations | `https://discord.com/api/webhooks/…` |

The URL is stored as a secret. It must be on `discord.com` or
`discordapp.com` (the hosts the plugin requests).
The URL is stored as a secret.

### Generic webhook

| Setting                 | Description                           | Example                       |
| ----------------------- | ------------------------------------- | ----------------------------- |
| **Generic webhook URL** | Any HTTP endpoint that accepts `POST` | `https://your-server/webhook` |

The POST body is JSON:

```json
{
  "hook": "card.step.after",
  "title": "Card done: Fix the bug",
  "body": "My Project — in_progress → done",
  "payload": { ... }
}
```

## Filtering

### Forward specific hooks only

Set **Events to forward** to a list of hook names, e.g.:

```
card.step.after
session.agent.ended
```

Leave empty to forward all five hooks.

### Worker sessions only

Enable **Worker sessions only** to suppress `session.agent.ended`
notifications for regular chat sessions — only worker sessions (background
agent runs) will produce a notification.

## Message format

Each notification is a short title + one-line body:

| Hook                  | Title                                                      | Body                            |
| --------------------- | ---------------------------------------------------------- | ------------------------------- |
| `card.step.after`     | `Card done: <title>` (or `Card step:` / `Card cancelled:`) | `<project> — <old> → <new>`     |
| `session.agent.ended` | `Agent <outcome>: <session>`                               | crash reason (if any)           |
| `worker.blocked`      | `Worker blocked: <card>`                                   | `<project> — <reason>`          |
| `project.paused`      | `Project paused: <project>`                                | `<source>` (and reason if any)  |
| `question.pending`    | `Question pending: <session>`                              | first 200 chars of the question |
