import { type Context, Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { PublicBusiness } from "../../shared/types";
import {
  cancelByToken,
  createBooking,
  findBusiness,
  findCustomerBooking,
  findService,
  listSlots,
  MAX_DAYS_AHEAD,
} from "../lib/bookings";
import { listHours, listServices } from "../lib/catalog";
import { localDate } from "../lib/time";
import { bookingSchema, readBody } from "../lib/validate";
import type { AppEnv } from "../types";

/** Routes that need no sign-in: a business's booking page, and a customer's own booking. */
export const publicRoutes = new Hono<AppEnv>();

async function loadBusiness(c: Context<AppEnv>, slug: string) {
  const business = await findBusiness(c.env.DB, slug);
  if (!business) throw new HTTPException(404, { message: "Business not found" });
  return business;
}

async function loadService(c: Context<AppEnv>, businessId: string, serviceId: string) {
  const service = await findService(c.env.DB, businessId, serviceId);
  if (!service) throw new HTTPException(404, { message: "That service is no longer offered" });
  return service;
}

publicRoutes.get("/businesses/:slug", async (c) => {
  const business = await loadBusiness(c, c.req.param("slug"));
  const [services, hours] = await Promise.all([
    listServices(c.env.DB, business.id),
    listHours(c.env.DB, business.id),
  ]);
  return c.json<PublicBusiness>({
    name: business.name,
    timezone: business.timezone,
    today: localDate(Date.now(), business.timezone),
    maxDaysAhead: MAX_DAYS_AHEAD,
    openWeekdays: hours.map((day) => day.weekday),
    services,
  });
});

publicRoutes.get("/businesses/:slug/slots", async (c) => {
  const business = await loadBusiness(c, c.req.param("slug"));
  const service = await loadService(c, business.id, c.req.query("service") ?? "");
  return c.json(await listSlots(c.env.DB, business, service, c.req.query("date") ?? ""));
});

publicRoutes.post("/businesses/:slug/bookings", async (c) => {
  const input = await readBody(c, bookingSchema);
  const business = await loadBusiness(c, c.req.param("slug"));
  const service = await loadService(c, business.id, input.serviceId);
  const token = await createBooking(c.env.DB, business, service, input);
  if (!token) {
    throw new HTTPException(409, { message: "That time was just taken. Please choose another." });
  }
  return c.json({ token }, 201);
});

publicRoutes.get("/bookings/:token", async (c) => {
  const booking = await findCustomerBooking(c.env.DB, c.req.param("token"));
  if (!booking) throw new HTTPException(404, { message: "Booking not found" });
  return c.json(booking);
});

publicRoutes.post("/bookings/:token/cancel", async (c) => {
  if (!(await cancelByToken(c.env.DB, c.req.param("token")))) {
    throw new HTTPException(409, { message: "This booking can no longer be cancelled" });
  }
  return c.body(null, 204);
});
