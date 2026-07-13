// Entry + hook dispatch. Parses the `{ hook, payload }` envelope and routes
// each notify hook to the dispatcher. The wasm export functions live in
// `index.ts`.

import { notifyAll } from "./dispatch";

/// Dispatch a hook call. Notify hooks are fire-and-forget — core ignores the
/// verdict. We return a `skip` envelope so the contract is satisfied.
export function dispatch(hook: string, payload: any): string {
  switch (hook) {
    case "card.step.after":
    case "session.agent.ended":
    case "worker.blocked":
    case "project.paused":
    case "question.pending":
      notifyAll(hook, payload);
      return JSON.stringify({ verdict: "skip" });
    default:
      return JSON.stringify({ verdict: "skip" });
  }
}
