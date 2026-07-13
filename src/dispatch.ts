// Notify dispatch: reads plugin settings, filters, formats one message, and
// POSTs to each configured channel. Errors on individual channels are logged
// and swallowed — a broken Discord webhook must not prevent the ntfy POST.

import { getSetting, httpRequest } from "./host";
import { formatMessage, shouldSend } from "./format";

/// Attempt one HTTP POST; log and swallow any error.
function tryPost(label: string, url: string, method: string, headers: Record<string, string>, body: string): void {
  try {
    httpRequest({ url, method, headers, body });
  } catch (e) {
    console.error(`notifier: ${label} POST failed: ${e}`);
  }
}

/// Main entry called from lib.ts for every notify hook. Reads settings,
/// filters, formats, and dispatches to all configured channels.
export function notifyAll(hook: string, payload: any): void {
  // ── filter ───────────────────────────────────────────────────────────────
  const eventsVal = getSetting("events");
  const events: string[] = Array.isArray(eventsVal) ? eventsVal : [];

  const workersOnlyVal = getSetting("workers_only");
  const workersOnly: boolean = workersOnlyVal === true;

  if (!shouldSend(hook, payload, events, workersOnly)) {
    return;
  }

  // ── format ───────────────────────────────────────────────────────────────
  const { title, body } = formatMessage(hook, payload);
  const text = `${title}\n${body}`;

  // ── ntfy ─────────────────────────────────────────────────────────────────
  const ntfyUrl = getSetting("ntfy_url");
  const ntfyTopic = getSetting("ntfy_topic");
  if (typeof ntfyUrl === "string" && ntfyUrl && typeof ntfyTopic === "string" && ntfyTopic) {
    const url = `${ntfyUrl.replace(/\/+$/, "")}/${ntfyTopic}`;
    tryPost("ntfy", url, "POST", { Title: title }, body);
  }

  // ── Telegram ─────────────────────────────────────────────────────────────
  const tgToken = getSetting("telegram_bot_token");
  const tgChat = getSetting("telegram_chat_id");
  if (typeof tgToken === "string" && tgToken && typeof tgChat === "string" && tgChat) {
    const url = `https://api.telegram.org/bot${tgToken}/sendMessage`;
    tryPost("Telegram", url, "POST",
      { "content-type": "application/json" },
      JSON.stringify({ chat_id: tgChat, text })
    );
  }

  // ── Discord ───────────────────────────────────────────────────────────────
  const discordUrl = getSetting("discord_webhook_url");
  if (typeof discordUrl === "string" && discordUrl) {
    tryPost("Discord", discordUrl, "POST",
      { "content-type": "application/json" },
      JSON.stringify({ content: text })
    );
  }

  // ── Generic webhook ───────────────────────────────────────────────────────
  const genericUrl = getSetting("generic_webhook_url");
  if (typeof genericUrl === "string" && genericUrl) {
    tryPost("generic webhook", genericUrl, "POST",
      { "content-type": "application/json" },
      JSON.stringify({ hook, title, body, payload })
    );
  }
}
