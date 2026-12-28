import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { addDays } from "../shared/dates";
import type { CustomerBooking } from "../shared/types";
import { addService, api, book, getSlots, openBusiness, SLUG } from "./helpers";

async function bookToken(serviceId: string, startsAt: number): Promise<string> {
  const res = await book(serviceId, startsAt);
  expect(res.status).toBe(201);
  return ((await res.json()) as { token: string }).token;
}

describe("free times", () => {
  it("fits the service inside opening hours", async () => {
    const { service, date, at } = await openBusiness();
    const slots = await getSlots(service.id, date);
    expect(slots).toHaveLength(9);
    expect(slots[0]).toBe(at("09:00"));
    expect(slots.at(-1)).toBe(at("11:00"));
  });

  it("offers nothing in the past, too far ahead, or for a bad date", async () => {
    const { service } = await openBusiness();
    const today = new Date().toISOString().slice(0, 10);
    for (const date of [addDays(today, -1), addDays(today, 61), "nonsense"]) {
      expect(await getSlots(service.id, date)).toEqual([]);
    }
  });

  it("hides every start that would overlap a booking, but allows back-to-back", async () => {
    const { service, date, at } = await openBusiness();
    await bookToken(service.id, at("10:00"));
    expect(await getSlots(service.id, date)).toEqual([at("09:00"), at("11:00")]);
  });
});

describe("booking", () => {
  it("lets only one of many simultaneous requests win", async () => {
    const { service, at } = await openBusiness();
    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, index) => book(service.id, at("10:00"), `Customer ${index}`)),
    );
    const statuses = responses.map((res) => res.status).sort();
    expect(statuses).toEqual([201, ...Array(9).fill(409)]);
  });

  it("refuses overlaps between services of different lengths", async () => {
    const { cookie, service, at } = await openBusiness(60);
    const short = await addService(cookie, 15);
    await bookToken(short.id, at("10:30"));
    expect((await book(service.id, at("10:00"))).status).toBe(409);
    expect((await book(service.id, at("10:45"))).status).toBe(201);
  });

  it("refuses times that aren't offered", async () => {
    const { service, at } = await openBusiness();
    for (const time of [at("08:00"), at("11:30"), at("09:07"), Date.now() - 60_000]) {
      expect((await book(service.id, time)).status).toBe(409);
    }
  });

  it("rejects bad details and unknown businesses or services", async () => {
    const { service, at } = await openBusiness();
    const path = `/public/businesses/${SLUG}/bookings`;
    const body = { serviceId: service.id, startsAt: at("09:00"), name: "Grace", email: "nope" };
    expect((await api(path, { method: "POST", body })).status).toBe(400);
    expect((await book("unknown", at("09:00"))).status).toBe(404);
    expect((await api("/public/businesses/unknown")).status).toBe(404);
  });
});

describe("a customer's private link", () => {
  it("shows the booking as it was made, even after the service changes", async () => {
    const { cookie, service, at } = await openBusiness();
    const token = await bookToken(service.id, at("09:00"));
    const body = { name: "Renamed", durationMin: 30, priceCents: 1 };
    await api(`/services/${service.id}`, { method: "PUT", cookie, body });

    const res = await api(`/public/bookings/${token}`);
    expect((await res.json()) as CustomerBooking).toEqual({
      businessName: "Test Salon",
      businessSlug: SLUG,
      timezone: "UTC",
      serviceName: "Service 60",
      priceCents: 5000,
      startsAt: at("09:00"),
      endsAt: at("10:00"),
      status: "confirmed",
    });
  });

  it("cancels once and frees the time", async () => {
    const { service, at } = await openBusiness();
    const cancel = `/public/bookings/${await bookToken(service.id, at("09:00"))}/cancel`;
    expect((await api(cancel, { method: "POST" })).status).toBe(204);
    expect((await api(cancel, { method: "POST" })).status).toBe(409);
    expect((await book(service.id, at("09:00"))).status).toBe(201);
  });

  it("can't cancel after the appointment starts, or with a wrong link", async () => {
    const { service, at } = await openBusiness();
    const token = await bookToken(service.id, at("09:00"));
    await env.DB.prepare("UPDATE bookings SET starts_at = 1").run();
    expect((await api(`/public/bookings/${token}/cancel`, { method: "POST" })).status).toBe(409);
    expect((await api("/public/bookings/wrong")).status).toBe(404);
    expect(await env.DB.prepare("SELECT status FROM bookings").first("status")).toBe("confirmed");
  });
});
