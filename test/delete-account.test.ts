import { env } from "cloudflare:workers";
import { expect, it } from "vitest";
import { api, book, openBusiness, SLUG, signInAs } from "./helpers";

const TABLES = ["users", "sessions", "businesses", "services", "opening_hours", "bookings"];
const count = (table: string) => env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).first("n");

it("deletes everything an owner has and nothing of anyone else's", async () => {
  const bob = await signInAs("Bob");
  const before = await Promise.all(TABLES.map(count));

  const { cookie, service, at } = await openBusiness();
  expect((await book(service.id, at("09:00"))).status).toBe(201);
  expect((await api("/me", { method: "DELETE", cookie })).status).toBe(204);

  expect(await Promise.all(TABLES.map(count))).toEqual(before);
  expect((await api("/me", { cookie })).status).toBe(401);
  expect((await api(`/public/businesses/${SLUG}`)).status).toBe(404);
  expect((await api("/me", { cookie: bob })).status).toBe(200);
});

it("needs a signed-in owner", async () => {
  expect((await api("/me", { method: "DELETE" })).status).toBe(401);
});
