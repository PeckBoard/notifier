// Notify dispatch: reads plugin settings, filters, formats one message, and
// POSTs to each configured channel. Errors on individual channels are logged
// and swallowed — a broken Discord webhook must not prevent the ntfy POST.

import { getSetting, httpRequest, log } from "peckboard-plugin-sdk";
import { formatMessage, shouldSend } from "./format";

/// Read a setting; a host error (for example a secret the operator did not
/// grant) is logged and read as unset, so the other channels still work.
function setting(key: string): any {
  try {
    return getSetting(key);
  } catch (e) {
    log("warn", `notifier: cannot read setting ${key}: ${e}`);
    return null;
  }
}

/// Attempt one HTTP POST; log and swallow any error.
function tryPost(
  label: string,
  url: string,
  method: string,
  headers: Record<string, string>,
  body: string,
): void {
  try {
    httpRequest({ url, method, headers, body });
  } catch (e) {
    log("error", `notifier: ${label} POST failed: ${e}`);
  }
}

/// Main entry called from lib.ts for every notify hook. Reads settings,
/// filters, formats, and dispatches to all configured channels.
export function notifyAll(hook: string, payload: any): void {
  // ── filter ───────────────────────────────────────────────────────────────
  const eventsVal = setting("events");
  const events: string[] = Array.isArray(eventsVal) ? eventsVal : [];

  const workersOnlyVal = setting("workers_only");
  const workersOnly: boolean = workersOnlyVal === true;

  if (!shouldSend(hook, payload, events, workersOnly)) {
    return;
  }

  // ── format ───────────────────────────────────────────────────────────────
  const { title, body } = formatMessage(hook, payload);
  const text = `${title}\n${body}`;

  // ── ntfy ─────────────────────────────────────────────────────────────────
  const ntfyUrl = setting("ntfy_url");
  const ntfyTopic = setting("ntfy_topic");
  if (
    typeof ntfyUrl === "string" &&
    ntfyUrl &&
    typeof ntfyTopic === "string" &&
    ntfyTopic
  ) {
    const url = `${ntfyUrl.replace(/\/+$/, "")}/${ntfyTopic}`;
    tryPost("ntfy", url, "POST", { Title: title }, body);
  }

  // ── Telegram ─────────────────────────────────────────────────────────────
  const tgToken = setting("telegram_bot_token");
  const tgChat = setting("telegram_chat_id");
  if (
    typeof tgToken === "string" &&
    tgToken &&
    typeof tgChat === "string" &&
    tgChat
  ) {
    const url = `https://api.telegram.org/bot${tgToken}/sendMessage`;
    tryPost(
      "Telegram",
      url,
      "POST",
      { "content-type": "application/json" },
      JSON.stringify({ chat_id: tgChat, text }),
    );
  }

  // ── Discord ───────────────────────────────────────────────────────────────
  const discordUrl = setting("discord_webhook_url");
  if (typeof discordUrl === "string" && discordUrl) {
    tryPost(
      "Discord",
      discordUrl,
      "POST",
      { "content-type": "application/json" },
      JSON.stringify({ content: text }),
    );
  }

  // ── Generic webhook ───────────────────────────────────────────────────────
  const genericUrl = setting("generic_webhook_url");
  if (typeof genericUrl === "string" && genericUrl) {
    tryPost(
      "generic webhook",
      genericUrl,
      "POST",
      { "content-type": "application/json" },
      JSON.stringify({ hook, title, body, payload }),
    );
  }
}
