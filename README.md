# notifier

Peckboard WASM plugin that forwards lifecycle events to **ntfy**,
**Telegram**, **Discord**, and/or a **generic webhook**.

## Events

The plugin subscribes to five hooks:

| Hook | Fires when |
| --- | --- |
| `card.step.after` | A card advances a workflow step |
| `session.agent.ended` | An agent run completes or crashes |
| `worker.blocked` | A worker card is auto-paused after repeated crashes |
| `project.paused` | A project is paused (manually or via crash) |
| `question.pending` | A session surfaces a question needing user input |

## Build

Requires [Node.js](https://nodejs.org) and the
[extism-js](https://github.com/extism/js-pdk) compiler on `PATH`:

```bash
cd peck-plugins/notifier
./build.sh          # produces dist/plugin.wasm
npm test            # run TS unit tests
```

## Install

Copy `dist/plugin.wasm` to your Peckboard data directory under
`plugins/notifier.wasm`, then restart Peckboard. Approve the plugin in
**Settings → Plugins**.

## Configuration

Open **Settings → Plugins → notifier → Settings** and fill in at least one
delivery channel.

### ntfy (self-hosted or ntfy.sh)

| Setting | Description | Example |
| --- | --- | --- |
| **ntfy base URL** | Root URL of your ntfy server | `https://ntfy.sh` or `http://192.168.1.10` |
| **ntfy topic** | Topic to publish to | `peckboard-alerts` |

The plugin POSTs plain-text to `<ntfy_url>/<ntfy_topic>` with a `Title`
header. Works with self-hosted ntfy over the LAN.

### Telegram

| Setting | Description | Example |
| --- | --- | --- |
| **Telegram bot token** | Token from [@BotFather](https://t.me/BotFather) | `123456:ABC-…` |
| **Telegram chat id** | Chat / channel id to send to | `-1001234567890` |

Both fields are required for Telegram delivery. The bot token is stored as a
secret and never echoed by the API.

### Discord

| Setting | Description | Example |
| --- | --- | --- |
| **Discord webhook URL** | Incoming webhook from Server Settings → Integrations | `https://discord.com/api/webhooks/…` |

The URL is stored as a secret.

### Generic webhook

| Setting | Description | Example |
| --- | --- | --- |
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

| Hook | Title | Body |
| --- | --- | --- |
| `card.step.after` | `Card done: <title>` (or `Card step:` / `Card cancelled:`) | `<project> — <old> → <new>` |
| `session.agent.ended` | `Agent <outcome>: <session>` | crash reason (if any) |
| `worker.blocked` | `Worker blocked: <card>` | `<project> — <reason>` |
| `project.paused` | `Project paused: <project>` | `<source>` (and reason if any) |
| `question.pending` | `Question pending: <session>` | first 200 chars of the question |
