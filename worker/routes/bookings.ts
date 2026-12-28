import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { addDays } from "../../shared/dates";
import type { BookingSummary, BookingView, OwnerBooking, OwnerBookings } from "../../shared/types";
import { localDate, startOfDay } from "../lib/time";
import { requireOwner } from "../middleware";
import type { AppEnv } from "../types";

const PAGE_SIZE = 50;

// Fixed SQL chosen by view name. ?2 is the current time.
const VIEWS: Record<BookingView, string> = {
  upcoming: "status = 'confirmed' AND ends_at > ?2 ORDER BY starts_at, id",
  past: "status = 'confirmed' AND ends_at <= ?2 ORDER BY starts_at DESC, id",
  cancelled: "status = 'cancelled' AND ?2 > 0 ORDER BY starts_at DESC, id",
};
const isView = (value: string): value is BookingView => Object.hasOwn(VIEWS, value);

export const bookings = new Hono<AppEnv>();
bookings.use(requireOwner);

bookings.get("/", async (c) => {
  const view = c.req.query("view") ?? "upcoming";
  const page = Number(c.req.query("page") ?? 0);
  if (!isView(view) || !Number.isInteger(page) || page < 0 || page > 10_000) {
    throw new HTTPException(400, { message: "Invalid view or page" });
  }
  // One extra row tells us whether there's another page.
  const { results } = await c.env.DB.prepare(
    `SELECT id, service_name AS serviceName, price_cents AS priceCents,
            customer_name AS customerName, customer_email AS customerEmail,
            starts_at AS startsAt, ends_at AS endsAt
     FROM bookings WHERE business_id = ?1 AND ${VIEWS[view]} LIMIT ?3 OFFSET ?4`,
  )
    .bind(c.var.owner.businessId, Date.now(), PAGE_SIZE + 1, page * PAGE_SIZE)
    .all<OwnerBooking>();
  return c.json<OwnerBookings>({
    bookings: results.slice(0, PAGE_SIZE),
    hasMore: results.length > PAGE_SIZE,
  });
});

bookings.get("/summary", async (c) => {
  const { businessId, timezone } = c.var.owner;
  const now = Date.now();
  const today = localDate(now, timezone);
  const [start, tomorrow, nextWeek] = [0, 1, 7].map((days) =>
    startOfDay(addDays(today, days), timezone),
  );
  const summary = await c.env.DB.prepare(
    `SELECT count(*) FILTER (WHERE starts_at < ?3) AS today,
            count(*) FILTER (WHERE starts_at < ?4) AS nextSevenDays,
            coalesce(sum(price_cents) FILTER (WHERE starts_at > ?5), 0) AS upcomingValueCents
     FROM bookings WHERE business_id = ?1 AND status = 'confirmed' AND starts_at >= ?2`,
  )
    .bind(businessId, start, tomorrow, nextWeek, now)
    .first<BookingSummary>();
  return c.json(summary);
});

bookings.post("/:id/cancel", async (c) => {
  const { meta } = await c.env.DB.prepare(
    `UPDATE bookings SET status = 'cancelled'
     WHERE id = ? AND business_id = ? AND status = 'confirmed' AND starts_at > ?`,
  )
    .bind(c.req.param("id"), c.var.owner.businessId, Date.now())
    .run();
  if (!meta.changes) {
    throw new HTTPException(409, { message: "This booking can no longer be cancelled" });
  }
  return c.body(null, 204);
});
