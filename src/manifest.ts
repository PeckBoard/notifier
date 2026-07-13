// The plugin manifest JSON body — identity, hooks, settings schema, and
// the permissions the host functions require.

const DESCRIPTION =
  "Peckboard notifier: forwards lifecycle events (card done, agent crashed, " +
  "worker blocked, project paused, question pending) to ntfy, Telegram, " +
  "Discord, and generic webhooks.";
const VERSION = "0.1.0";
const REPOSITORY = "https://github.com/PeckBoard/notifier";

/// Build the manifest JSON string. `index.ts`'s `manifest()` export wraps this.
export function manifestJson(): string {
  const manifest = {
    description: DESCRIPTION,
    version: VERSION,
    repository: REPOSITORY,

    hooks: [
      "card.step.after",
      "session.agent.ended",
      "worker.blocked",
      "project.paused",
      "question.pending",
    ],

    permissions: ["http_request"],

    settings: [
      {
        key: "ntfy_url",
        title: "ntfy base URL",
        type: "url",
        description:
          "Base URL of your ntfy server, e.g. https://ntfy.sh or http://192.168.1.10.",
        placeholder: "https://ntfy.sh",
      },
      {
        key: "ntfy_topic",
        title: "ntfy topic",
        type: "string",
        description: "ntfy topic to publish to, e.g. peckboard-alerts.",
        placeholder: "peckboard-alerts",
      },
      {
        key: "telegram_bot_token",
        title: "Telegram bot token",
        type: "string",
        secret: true,
        description:
          "Telegram bot token from @BotFather (e.g. 123456:ABC-…). " +
          "Required together with chat id.",
        placeholder: "123456:ABC-…",
      },
      {
        key: "telegram_chat_id",
        title: "Telegram chat id",
        type: "string",
        description:
          "Telegram chat / channel id to send to (positive for user, " +
          "negative for group/channel).",
        placeholder: "-1001234567890",
      },
      {
        key: "discord_webhook_url",
        title: "Discord webhook URL",
        type: "string",
        secret: true,
        description:
          "Discord incoming webhook URL from Server Settings → Integrations.",
        placeholder: "https://discord.com/api/webhooks/…",
      },
      {
        key: "generic_webhook_url",
        title: "Generic webhook URL",
        type: "url",
        description:
          "POST target for a generic JSON webhook. Body: " +
          "{hook, title, body, payload}.",
        placeholder: "https://your-server/webhook",
      },
      {
        key: "events",
        title: "Events to forward",
        type: "string_list",
        description:
          "Hook names to forward, e.g. card.step.after. Leave empty to " +
          "forward all subscribed hooks.",
      },
      {
        key: "workers_only",
        title: "Worker sessions only",
        type: "boolean",
        default: false,
        description:
          "When enabled, session.agent.ended notifications are only sent " +
          "for worker sessions (not regular chat sessions).",
      },
    ],
  };
  return JSON.stringify(manifest);
}
