// Pure formatters for each lifecycle hook. No host calls — safe to import
// under vitest without an Extism runtime.

export interface HookMessage {
  title: string;
  body: string;
}

/// Format a human-readable notification message for the given hook + payload.
export function formatMessage(hook: string, payload: any): HookMessage {
  switch (hook) {
    case "card.step.after": {
      const title: string = payload?.card_title ?? "";
      const project: string = payload?.project_name ?? "";
      const oldStep: string = payload?.old_step ?? "";
      const newStep: string = payload?.new_step ?? "";
      const terminal: boolean = payload?.terminal === true;
      let prefix: string;
      if (terminal) {
        prefix = newStep === "done" ? "Card done" : "Card cancelled";
      } else {
        prefix = "Card step";
      }
      return {
        title: `${prefix}: ${title}`,
        body: `${project} — ${oldStep} → ${newStep}`,
      };
    }

    case "session.agent.ended": {
      const name: string = payload?.session_name ?? "";
      const outcome: string = payload?.outcome ?? "ended";
      const reason: string | null = payload?.reason ?? null;
      return {
        title: `Agent ${outcome}: ${name}`,
        body: reason ?? outcome,
      };
    }

    case "worker.blocked": {
      const cardTitle: string = payload?.card_title ?? "";
      const project: string = payload?.project_name ?? "";
      const reason: string = payload?.reason ?? "";
      return {
        title: `Worker blocked: ${cardTitle}`,
        body: `${project} — ${reason}`,
      };
    }

    case "project.paused": {
      const name: string = payload?.project_name ?? "";
      const source: string = payload?.source ?? "";
      const reason: string | null = payload?.reason ?? null;
      const bodyParts = [source, reason].filter(Boolean);
      return {
        title: `Project paused: ${name}`,
        body: bodyParts.join(" — "),
      };
    }

    case "question.pending": {
      const name: string = payload?.session_name ?? "";
      const preview: string = payload?.preview ?? "";
      return {
        title: `Question pending: ${name}`,
        body: preview,
      };
    }

    default:
      return {
        title: hook,
        body: JSON.stringify(payload),
      };
  }
}

/// Decide whether to forward this hook given the filter settings.
///
/// - `events`: non-empty list means only forward hooks in that list;
///   empty/null means forward all.
/// - `workersOnly`: when true, `session.agent.ended` is dropped if the
///   session is not a worker (`is_worker !== true`).
export function shouldSend(
  hook: string,
  payload: any,
  events: string[],
  workersOnly: boolean
): boolean {
  if (events.length > 0 && !events.includes(hook)) {
    return false;
  }
  if (workersOnly && hook === "session.agent.ended" && payload?.is_worker !== true) {
    return false;
  }
  return true;
}
