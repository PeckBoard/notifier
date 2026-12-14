import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { setHostFunctionsForTesting } from "peckboard-plugin-sdk";
import { handle } from "../src/index";

// ── fake host ────────────────────────────────────────────────────────────────

interface Sent {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

let settings: Record<string, unknown>;
let denied: Set<string>;
let failing: Set<string>;
let sent: Sent[];
let logs: string[];

beforeEach(() => {
  settings = {};
  denied = new Set();
  failing = new Set();
  sent = [];
  logs = [];
  setHostFunctionsForTesting({
    get_plugin_setting(input: string) {
      const { key } = JSON.parse(input);
      if (denied.has(key)) throw `denied: secret '${key}' is not granted`;
      return JSON.stringify({ value: settings[key] ?? null });
    },
    http_request(input: string) {
      const req: Sent = JSON.parse(input);
      if ([...failing].some((h) => req.url.includes(h))) {
        return JSON.stringify({ error: "connection refused" });
      }
      sent.push(req);
      return JSON.stringify({
        status: 200,
        headers: {},
        body: "",
        truncated: false,
        final_url: req.url,
      });
    },
    log(input: string) {
      logs.push(JSON.parse(input).message);
      return "{}";
    },
  });
});

const cardDone = JSON.stringify({
  card_title: "Ship It",
  project_name: "Proj",
  old_step: "in_progress",
  new_step: "done",
  terminal: true,
});

function allChannels() {
  settings = {
    ntfy_url: "https://ntfy.example.com/",
    ntfy_topic: "alerts",
    telegram_bot_token: "123:ABC",
    telegram_chat_id: "-100",
    discord_webhook_url: "https://discord.com/api/webhooks/1/x",
    generic_webhook_url: "https://hooks.example.com/in",
  };
}

// ── handle / dispatch ────────────────────────────────────────────────────────

describe("handle", () => {
  it("posts one message to every configured channel and returns skip", () => {
    allChannels();
    expect(handle("card.step.after", cardDone)).toEqual({ verdict: "skip" });
    expect(sent.map((r) => r.url)).toEqual([
      "https://ntfy.example.com/alerts",
      "https://api.telegram.org/bot123:ABC/sendMessage",
      "https://discord.com/api/webhooks/1/x",
      "https://hooks.example.com/in",
    ]);
    const [ntfy, tg, discord, generic] = sent;
    expect(ntfy.method).toBe("POST");
    expect(ntfy.headers).toEqual({ Title: "Card done: Ship It" });
    expect(ntfy.body).toBe("Proj — in_progress → done");
    expect(JSON.parse(tg.body!)).toEqual({
      chat_id: "-100",
      text: "Card done: Ship It\nProj — in_progress → done",
    });
    expect(JSON.parse(discord.body!)).toEqual({
      content: "Card done: Ship It\nProj — in_progress → done",
    });
    const g = JSON.parse(generic.body!);
    expect(g.hook).toBe("card.step.after");
    expect(g.title).toBe("Card done: Ship It");
    expect(g.payload.card_title).toBe("Ship It");
  });

  it("all five hooks are delivered", () => {
    settings = { generic_webhook_url: "https://hooks.example.com/in" };
    for (const hook of [
      "card.step.after",
      "session.agent.ended",
      "worker.blocked",
      "project.paused",
      "question.pending",
    ]) {
      handle(hook, "{}");
    }
    expect(sent.map((r) => JSON.parse(r.body!).hook)).toEqual([
      "card.step.after",
      "session.agent.ended",
      "worker.blocked",
      "project.paused",
      "question.pending",
    ]);
  });

  it("unknown hooks send nothing", () => {
    allChannels();
    expect(handle("timer.tick", "{}")).toEqual({ verdict: "skip" });
    expect(sent).toEqual([]);
  });

  it("no channel configured sends nothing", () => {
    handle("card.step.after", cardDone);
    expect(sent).toEqual([]);
  });

  it("events filter drops hooks that are not listed", () => {
    allChannels();
    settings.events = ["worker.blocked"];
    handle("card.step.after", cardDone);
    expect(sent).toEqual([]);
    handle("worker.blocked", "{}");
    expect(sent.length).toBe(4);
  });

  it("workers_only drops session.agent.ended of a chat session", () => {
    settings = {
      generic_webhook_url: "https://hooks.example.com/in",
      workers_only: true,
    };
    handle(
      "session.agent.ended",
      JSON.stringify({
        session_name: "Chat",
        is_worker: false,
        outcome: "completed",
      }),
    );
    expect(sent).toEqual([]);
    handle(
      "session.agent.ended",
      JSON.stringify({
        session_name: "W",
        is_worker: true,
        outcome: "crashed",
      }),
    );
    expect(sent.length).toBe(1);
  });

  it("a failing channel does not stop the others", () => {
    allChannels();
    failing.add("discord.com");
    handle("card.step.after", cardDone);
    expect(sent.map((r) => r.url)).toEqual([
      "https://ntfy.example.com/alerts",
      "https://api.telegram.org/bot123:ABC/sendMessage",
      "https://hooks.example.com/in",
    ]);
    expect(
      logs.some(
        (m) =>
          m.includes("Discord POST failed") && m.includes("connection refused"),
      ),
    ).toBe(true);
  });

  it("a secret the operator did not grant is read as unset", () => {
    allChannels();
    denied.add("telegram_bot_token");
    handle("card.step.after", cardDone);
    expect(sent.map((r) => r.url)).not.toContain(
      "https://api.telegram.org/bot123:ABC/sendMessage",
    );
    expect(sent.length).toBe(3);
    expect(
      logs.some((m) => m.includes("cannot read setting telegram_bot_token")),
    ).toBe(true);
  });
});

// ── manifest ─────────────────────────────────────────────────────────────────

describe("manifest.json", () => {
  const m = JSON.parse(
    readFileSync(new URL("../manifest.json", import.meta.url), "utf8"),
  );

  it("keeps the plugin id and the setting ids", () => {
    expect(m.id).toBe("notifier");
    expect(m.settings.map((s: any) => s.id)).toEqual([
      "ntfy_url",
      "ntfy_topic",
      "telegram_bot_token",
      "telegram_chat_id",
      "discord_webhook_url",
      "generic_webhook_url",
      "events",
      "workers_only",
    ]);
  });

  it("subscribes the five hooks", () => {
    expect(m.hooks).toEqual([
      "card.step.after",
      "session.agent.ended",
      "worker.blocked",
      "project.paused",
      "question.pending",
    ]);
  });

  it("marks the capabilities it needs only for hook payloads hooks_only", () => {
    // The code calls only get_plugin_setting and http_request; cards,
    // sessions-read, questions and projects are there for the payloads of
    // the subscribed hooks, so the component imports none of their functions.
    expect(m.hooks_only).toEqual([
      "cards",
      "sessions-read",
      "questions",
      "projects",
    ]);
    for (const c of m.hooks_only) expect(m.capabilities).toContain(c);
  });

  it("lists exactly the two secret settings under secrets", () => {
    const secret = m.settings
      .filter((s: any) => s.secret)
      .map((s: any) => s.id);
    expect(secret).toEqual(["telegram_bot_token", "discord_webhook_url"]);
    expect(m.secrets).toEqual(secret);
  });

  it("names the origin settings and fixed hosts the channels use", () => {
    expect(m.network.origin_settings).toEqual([
      "ntfy_url",
      "generic_webhook_url",
    ]);
    expect(m.network.hosts).toEqual([
      "api.telegram.org",
      "discord.com",
      "discordapp.com",
    ]);
  });

  it("version is the package version", () => {
    const pkg = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    );
    expect(m.version).toBe(pkg.version);
  });
});
