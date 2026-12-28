import { env, exports } from "cloudflare:workers";
import { createSession, findOrCreateUser } from "../worker/lib/accounts";

export const ORIGIN = "https://example.com";

/** Calls the API the way a browser on our own site would. */
export function api(
  path: string,
  options: { method?: string; body?: unknown; cookie?: string; headers?: HeadersInit } = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has("Origin")) headers.set("Origin", ORIGIN);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  return exports.default.fetch(`${ORIGIN}/api${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    redirect: "manual",
  });
}

export async function signInAs(name: string): Promise<string> {
  const userId = await findOrCreateUser(env.DB, {
    sub: `sub-${name}`,
    email: `${name.toLowerCase()}@example.com`,
    name,
  });
  return `session=${await createSession(env.DB, userId)}`;
}
