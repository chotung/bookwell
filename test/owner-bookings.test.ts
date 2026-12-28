import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { BookingSummary, OwnerBookings } from "../shared/types";
import { api, book, openBusiness, signInAs } from "./helpers";

const HOUR = 60 * 60 * 1000;

const list = async (cookie: string, query = "") =>
  (await (await api(`/bookings${query}`, { cookie })).json()) as OwnerBookings;
const names = async (cookie: string, query: string) =>
  (await list(cookie, query)).bookings.map((booking) => booking.customerName);

/** Moves a booking in time directly, since the API only accepts future times. */
const move = (name: string, startsAt: number) =>
  env.DB.prepare("UPDATE bookings SET starts_at = ?, ends_at = ? WHERE customer_name = ?")
    .bind(startsAt, startsAt + HOUR, name)
    .run();

describe("owner bookings", () => {
  it("sorts bookings into upcoming, past and cancelled", async () => {
    const { cookie, service, at } = await openBusiness();
    await book(service.id, at("11:00"), "Late");
    await book(service.id, at("10:00"), "Early");
    await book(service.id, at("09:00"), "Done");
    await move("Done", Date.now() - 48 * HOUR);
    expect(await names(cookie, "")).toEqual(["Early", "Late"]);
    expect(await names(cookie, "?view=past")).toEqual(["Done"]);

    const [early] = (await list(cookie)).bookings;
    const res = await api(`/bookings/${early?.id}/cancel`, { method: "POST", cookie });
    expect(res.status).toBe(204);
    expect(await names(cookie, "")).toEqual(["Late"]);
    expect(await names(cookie, "?view=cancelled")).toEqual(["Early"]);
  });

  it("summarizes confirmed bookings only", async () => {
    const { cookie, service, at } = await openBusiness();
    await book(service.id, at("09:00"), "Tomorrow");
    await book(service.id, at("10:00"), "Later");
    await book(service.id, at("11:00"), "Cancelled");
    await move("Tomorrow", Date.now() + 24 * HOUR);
    const { bookings } = await list(cookie);
    const cancelled = bookings.find((booking) => booking.customerName === "Cancelled");
    await api(`/bookings/${cancelled?.id}/cancel`, { method: "POST", cookie });

    const summary = await (await api("/bookings/summary", { cookie })).json();
    expect(summary as BookingSummary).toEqual({
      today: 0,
      nextSevenDays: 1,
      upcomingValueCents: 10000,
    });
  });

  it("pages through long lists", async () => {
    const { cookie, service, at } = await openBusiness();
    await book(service.id, at("09:00"));
    await env.DB.prepare(
      `INSERT INTO bookings
       SELECT 'copy-' || value, business_id, service_id, service_name, price_cents, customer_name,
              customer_email, starts_at + value * 86400000, ends_at + value * 86400000, status,
              'copy-' || value, created_at
       FROM bookings, json_each(?)`,
    )
      .bind(JSON.stringify(Array.from({ length: 50 }, (_, index) => index + 1)))
      .run();
    const first = await list(cookie);
    const second = await list(cookie, "?page=1");
    expect([first.bookings.length, first.hasMore]).toEqual([50, true]);
    expect([second.bookings.length, second.hasMore]).toEqual([1, false]);
  });

  it("keeps one owner out of another's bookings", async () => {
    const { cookie, service, at } = await openBusiness();
    await book(service.id, at("09:00"));
    const [booking] = (await list(cookie)).bookings;
    const bob = await signInAs("Bob");
    expect((await list(bob)).bookings).toEqual([]);
    const res = await api(`/bookings/${booking?.id}/cancel`, { method: "POST", cookie: bob });
    expect(res.status).toBe(409);
    expect((await list(cookie)).bookings).toHaveLength(1);
    expect((await api("/bookings")).status).toBe(401);
  });

  it("rejects unknown views and pages", async () => {
    const cookie = await signInAs("Ada");
    for (const query of ["?view=constructor", "?page=-1", "?page=x"]) {
      expect((await api(`/bookings${query}`, { cookie })).status).toBe(400);
    }
  });
});
