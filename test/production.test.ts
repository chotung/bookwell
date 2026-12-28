import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import worker from "../worker/index";
import { api, signInAs } from "./helpers";

it("limits one visitor's booking attempts without affecting others", async () => {
  const attempt = (ip: string) =>
    api("/public/bookings/wrong/cancel", { method: "POST", headers: { "CF-Connecting-IP": ip } });
  const statuses: number[] = [];
  for (let i = 0; i < 25; i++) statuses.push((await attempt("203.0.113.1")).status);
  expect(statuses[0]).toBe(409);
  expect(statuses.at(-1)).toBe(429);
  expect((await attempt("203.0.113.2")).status).toBe(409);
});

it("marks API responses as private, including errors", async () => {
  for (const path of ["/health", "/me", "/nope"]) {
    expect((await api(path)).headers.get("Cache-Control")).toBe("no-store");
  }
});

it("clears only expired sessions in the daily job", async () => {
  await signInAs("Ada");
  await env.DB.prepare("UPDATE sessions SET expires_at = 1").run();
  const bob = await signInAs("Bob");
  await worker.scheduled({} as ScheduledController, env);
  expect(await env.DB.prepare("SELECT count(*) AS n FROM sessions").first("n")).toBe(1);
  expect((await api("/me", { cookie: bob })).status).toBe(200);
});
