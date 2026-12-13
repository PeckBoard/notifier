// Hook dispatch: routes each notify hook to the dispatcher. The component
// exports live in `index.ts`.

import { Verdict, type VerdictValue } from "peckboard-plugin-sdk";
import { notifyAll } from "./dispatch";

/// Dispatch a hook call. Notify hooks are fire-and-forget — core ignores the
/// verdict. We return a `skip` verdict so the contract is satisfied.
export function dispatch(hook: string, payload: any): VerdictValue {
  switch (hook) {
    case "card.step.after":
    case "session.agent.ended":
    case "worker.blocked":
    case "project.paused":
    case "question.pending":
      notifyAll(hook, payload);
      return Verdict.skip();
    default:
      return Verdict.skip();
  }
}
