// Component entry: `peck-plugin-build` wraps these exports into the
// `peckboard:plugin` world (`setup`, `handle`, `shutdown`). The hook dispatch
// lives in `lib.ts`.

import { dispatch } from "./lib";

export function handle(hook: string, payload: string): unknown {
  let parsed: unknown = {};
  try {
    parsed = payload ? JSON.parse(payload) : {};
  } catch {
    parsed = {};
  }
  return dispatch(hook, parsed ?? {});
}
