import { describe, it, expect } from "vitest";
import { formatMessage, shouldSend } from "../src/format";

// ── formatMessage ────────────────────────────────────────────────────────────

describe("formatMessage", () => {
  it("card.step.after non-terminal", () => {
    const msg = formatMessage("card.step.after", {
      card_title: "My Card",
      project_name: "My Project",
      old_step: "backlog",
      new_step: "in_progress",
      terminal: false,
    });
    expect(msg.title).toBe("Card step: My Card");
    expect(msg.body).toBe("My Project — backlog → in_progress");
  });

  it("card.step.after terminal done", () => {
    const msg = formatMessage("card.step.after", {
      card_title: "Ship It",
      project_name: "Proj",
      old_step: "in_progress",
      new_step: "done",
      terminal: true,
    });
    expect(msg.title).toBe("Card done: Ship It");
    expect(msg.body).toBe("Proj — in_progress → done");
  });

  it("card.step.after terminal wont_do", () => {
    const msg = formatMessage("card.step.after", {
      card_title: "Skipped",
      project_name: "Proj",
      old_step: "backlog",
      new_step: "wont_do",
      terminal: true,
    });
    expect(msg.title).toBe("Card cancelled: Skipped");
    expect(msg.body).toBe("Proj — backlog → wont_do");
  });

  it("session.agent.ended completed no reason", () => {
    const msg = formatMessage("session.agent.ended", {
      session_name: "Chat",
      is_worker: false,
      outcome: "completed",
      reason: null,
    });
    expect(msg.title).toBe("Agent completed: Chat");
    expect(msg.body).toBe("completed");
  });

  it("session.agent.ended crashed with reason", () => {
    const msg = formatMessage("session.agent.ended", {
      session_name: "Worker",
      is_worker: true,
      outcome: "crashed",
      reason: "OOM",
    });
    expect(msg.title).toBe("Agent crashed: Worker");
    expect(msg.body).toBe("OOM");
  });

  it("worker.blocked", () => {
    const msg = formatMessage("worker.blocked", {
      card_title: "Bugfix",
      project_name: "App",
      reason: "too many crashes",
    });
    expect(msg.title).toBe("Worker blocked: Bugfix");
    expect(msg.body).toBe("App — too many crashes");
  });

  it("project.paused crash with reason", () => {
    const msg = formatMessage("project.paused", {
      project_name: "App",
      source: "crash",
      reason: "OOM",
    });
    expect(msg.title).toBe("Project paused: App");
    expect(msg.body).toBe("crash — OOM");
  });

  it("project.paused manual no reason", () => {
    const msg = formatMessage("project.paused", {
      project_name: "App",
      source: "manual",
      reason: null,
    });
    expect(msg.title).toBe("Project paused: App");
    expect(msg.body).toBe("manual");
  });

  it("question.pending", () => {
    const msg = formatMessage("question.pending", {
      session_name: "Worker",
      preview: "Should I delete the DB?",
    });
    expect(msg.title).toBe("Question pending: Worker");
    expect(msg.body).toBe("Should I delete the DB?");
  });

  it("unknown hook returns hook name and payload JSON", () => {
    const msg = formatMessage("some.unknown.hook", { x: 1 });
    expect(msg.title).toBe("some.unknown.hook");
    expect(msg.body).toContain("\"x\":1");
  });
});

// ── shouldSend ───────────────────────────────────────────────────────────────

describe("shouldSend", () => {
  const workerPayload = { is_worker: true };
  const chatPayload = { is_worker: false };

  it("empty events + workersOnly=false passes all hooks", () => {
    expect(shouldSend("card.step.after", {}, [], false)).toBe(true);
    expect(shouldSend("session.agent.ended", chatPayload, [], false)).toBe(true);
    expect(shouldSend("worker.blocked", {}, [], false)).toBe(true);
    expect(shouldSend("project.paused", {}, [], false)).toBe(true);
    expect(shouldSend("question.pending", {}, [], false)).toBe(true);
  });

  it("events filter: matching hook passes", () => {
    expect(shouldSend("card.step.after", {}, ["card.step.after"], false)).toBe(true);
  });

  it("events filter: non-matching hook is blocked", () => {
    expect(shouldSend("session.agent.ended", chatPayload, ["card.step.after"], false)).toBe(false);
  });

  it("events filter: multiple hooks — only listed ones pass", () => {
    const events = ["card.step.after", "worker.blocked"];
    expect(shouldSend("card.step.after", {}, events, false)).toBe(true);
    expect(shouldSend("worker.blocked", {}, events, false)).toBe(true);
    expect(shouldSend("project.paused", {}, events, false)).toBe(false);
    expect(shouldSend("question.pending", {}, events, false)).toBe(false);
  });

  it("workersOnly=true blocks non-worker session.agent.ended", () => {
    expect(shouldSend("session.agent.ended", chatPayload, [], true)).toBe(false);
  });

  it("workersOnly=true passes worker session.agent.ended", () => {
    expect(shouldSend("session.agent.ended", workerPayload, [], true)).toBe(true);
  });

  it("workersOnly=true does not affect other hooks", () => {
    expect(shouldSend("card.step.after", {}, [], true)).toBe(true);
    expect(shouldSend("worker.blocked", {}, [], true)).toBe(true);
    expect(shouldSend("project.paused", {}, [], true)).toBe(true);
    expect(shouldSend("question.pending", {}, [], true)).toBe(true);
  });

  it("workersOnly=true + events filter: both rules apply", () => {
    // events filter wins first — session.agent.ended not in list
    expect(shouldSend("session.agent.ended", workerPayload, ["card.step.after"], true)).toBe(false);
    // events passes, but workersOnly blocks non-worker
    expect(shouldSend("session.agent.ended", chatPayload, ["session.agent.ended"], true)).toBe(false);
    // events passes AND is_worker — allowed
    expect(shouldSend("session.agent.ended", workerPayload, ["session.agent.ended"], true)).toBe(true);
  });
});
