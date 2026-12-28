import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

it("reports healthy", async () => {
  const res = await exports.default.fetch("https://example.com/api/health");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});

it("returns JSON for unknown API routes", async () => {
  const res = await exports.default.fetch("https://example.com/api/nope");
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "Not found" });
});
