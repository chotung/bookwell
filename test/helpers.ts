import { env, exports } from "cloudflare:workers";
import { addDays } from "../shared/dates";
import type { Service } from "../shared/types";
import { createSession, findOrCreateUser } from "../worker/lib/accounts";

export const ORIGIN = "https://example.com";

/** Calls the API the way a browser on our own site would. */
export function api(
  path: string,
  options: { method?: string; body?: unknown; cookie?: string; headers?: HeadersInit } = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  if (!headers.has("Origin")) headers.set("Origin", ORIGIN);
  // A new visitor each time, so tests don't use up each other's rate limits.
  if (!headers.has("CF-Connecting-IP")) headers.set("CF-Connecting-IP", crypto.randomUUID());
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

export const SLUG = "test-salon";

/** An owner in UTC who is open 9:00 to 12:00 every day, with one service. */
export async function openBusiness(durationMin = 60) {
  const cookie = await signInAs("Ada");
  await env.DB.prepare("UPDATE services SET archived = 1").run();
  await api("/business", {
    method: "PUT",
    cookie,
    body: {
      name: "Test Salon",
      slug: SLUG,
      timezone: "UTC",
      hours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, openMin: 540, closeMin: 720 })),
    },
  });
  const service = await addService(cookie, durationMin);
  const date = addDays(new Date().toISOString().slice(0, 10), 7);
  const at = (time: string) => Date.parse(`${date}T${time}:00Z`);
  return { cookie, service, date, at };
}

export async function addService(cookie: string, durationMin: number): Promise<Service> {
  const body = { name: `Service ${durationMin}`, durationMin, priceCents: 5000 };
  const res = await api("/services", { method: "POST", cookie, body });
  return res.json();
}

export async function getSlots(serviceId: string, date: string): Promise<number[]> {
  const res = await api(`/public/businesses/${SLUG}/slots?service=${serviceId}&date=${date}`);
  return res.json();
}

export function book(serviceId: string, startsAt: number, name = "Grace"): Promise<Response> {
  const body = { serviceId, startsAt, name, email: "grace@example.com" };
  return api(`/public/businesses/${SLUG}/bookings`, { method: "POST", body });
}
