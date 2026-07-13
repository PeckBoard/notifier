// FFI layer: the Peckboard core host functions this plugin calls, and the
// host_call marshaling helper. Host calls are kept LAZY (inside functions) so
// the pure modules load under vitest without an Extism runtime.

type HostFn = (offset: bigint) => bigint;

/// Call a host function and parse its JSON response, surfacing an
/// `{"error": ...}` envelope (or a trap) as a thrown Error.
export function hostCall(name: string, input: unknown): any {
  const f = (Host.getFunctions() as Record<string, HostFn>)[name];
  const mem = Memory.fromString(JSON.stringify(input));
  const out = f(mem.offset);
  const parsed = JSON.parse(Memory.find(out).readString());
  if (parsed && parsed.error !== undefined && parsed.error !== null) {
    throw new Error(String(parsed.error));
  }
  return parsed;
}

/// Read one of this plugin's stored settings by key.
/// Returns the JSON value (string, boolean, array, …) or null if unset.
export function getSetting(key: string): any {
  const result = hostCall("peckboard_get_plugin_setting", { key });
  return result?.value ?? null;
}

/// Perform an outbound HTTP request via the `http_request` host function.
/// Input shape: `{url, method?, headers?, body?, timeout_secs?}`.
/// Returns `{status, headers, body, truncated, final_url}`.
export function httpRequest(input: {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeout_secs?: number;
}): any {
  return hostCall("peckboard_http_request", input);
}
