import { describe, expect, it } from "vitest";
import type { BusinessInput, Service } from "../shared/types";
import { api, signInAs } from "./helpers";

const haircut = { name: "Haircut", durationMin: 45, priceCents: 4000 };
const listFor = async (cookie: string) =>
  (await (await api("/services", { cookie })).json()) as Service[];

describe("services", () => {
  it("starts with samples, added only once", async () => {
    await signInAs("Ada");
    const services = await listFor(await signInAs("Ada"));
    expect(services.map((service) => service.name)).toEqual([
      "Consultation",
      "Standard appointment",
      "Extended appointment",
    ]);
  });

  it("adds, edits and removes a service", async () => {
    const cookie = await signInAs("Ada");
    const created = await api("/services", { method: "POST", cookie, body: haircut });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as Service;

    const body = { ...haircut, priceCents: 4500 };
    expect((await api(`/services/${id}`, { method: "PUT", cookie, body })).status).toBe(200);
    expect(await listFor(cookie)).toContainEqual({ id, ...body });

    expect((await api(`/services/${id}`, { method: "DELETE", cookie })).status).toBe(204);
    expect((await listFor(cookie)).some((service) => service.id === id)).toBe(false);
  });

  it("keeps one owner out of another's services", async () => {
    const ada = await signInAs("Ada");
    const bob = await signInAs("Bob");
    const [target] = await listFor(ada);
    const path = `/services/${target?.id}`;
    expect((await api(path, { method: "PUT", cookie: bob, body: haircut })).status).toBe(404);
    expect((await api(path, { method: "DELETE", cookie: bob })).status).toBe(404);
    expect((await listFor(ada))[0]).toEqual(target);
  });

  it.each([
    [{ ...haircut, name: "  " }, "Enter a service name"],
    [{ ...haircut, durationMin: 20 }, "Use a duration in steps of 15 minutes"],
    [{ ...haircut, priceCents: -1 }, "Enter a valid price"],
  ])("rejects invalid input %#", async (body, error) => {
    const cookie = await signInAs("Ada");
    const res = await api("/services", { method: "POST", cookie, body });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error });
  });
});

describe("business settings", () => {
  const settings: BusinessInput = {
    name: "Ada's Salon",
    slug: "adas-salon",
    timezone: "Europe/London",
    hours: [{ weekday: 6, openMin: 600, closeMin: 900 }],
  };

  it("saves details and replaces the opening hours", async () => {
    const cookie = await signInAs("Ada");
    expect((await api("/business", { method: "PUT", cookie, body: settings })).status).toBe(200);
    expect(await (await api("/business", { cookie })).json()).toEqual(settings);
  });

  it("refuses a link that's taken and leaves the old settings alone", async () => {
    await api("/business", { method: "PUT", cookie: await signInAs("Ada"), body: settings });
    const bob = await signInAs("Bob");
    const before = await (await api("/business", { cookie: bob })).json();
    const res = await api("/business", { method: "PUT", cookie: bob, body: settings });
    expect(res.status).toBe(409);
    expect(await (await api("/business", { cookie: bob })).json()).toEqual(before);
  });

  it.each([
    { slug: "Not Valid" },
    { timezone: "Mars/Olympus" },
    { hours: [{ weekday: 1, openMin: 900, closeMin: 600 }] },
    {
      hours: [
        { weekday: 1, openMin: 600, closeMin: 900 },
        { weekday: 1, openMin: 600, closeMin: 900 },
      ],
    },
  ])("rejects invalid settings %#", async (change) => {
    const cookie = await signInAs("Ada");
    const body = { ...settings, ...change };
    expect((await api("/business", { method: "PUT", cookie, body })).status).toBe(400);
  });
});
