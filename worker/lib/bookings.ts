import { addDays, isDate, weekdayOf } from "../../shared/dates";
import type { BookingInput, CustomerBooking, Service } from "../../shared/types";
import { randomToken, sha256 } from "./crypto";
import { localDate, localTimes } from "./time";

export const MAX_DAYS_AHEAD = 60;
const SLOT_STEP_MIN = 15;

export interface BookableBusiness {
  id: string;
  name: string;
  timezone: string;
}

export async function findBusiness(db: D1Database, slug: string): Promise<BookableBusiness | null> {
  return db
    .prepare("SELECT id, name, timezone FROM businesses WHERE slug = ?")
    .bind(slug)
    .first<BookableBusiness>();
}

export async function findService(
  db: D1Database,
  businessId: string,
  serviceId: string,
): Promise<Service | null> {
  return db
    .prepare(
      `SELECT id, name, duration_min AS durationMin, price_cents AS priceCents
       FROM services WHERE id = ? AND business_id = ? AND archived = 0`,
    )
    .bind(serviceId, businessId)
    .first<Service>();
}

/** Free start times on a local date, in order, as UTC milliseconds. */
export async function listSlots(
  db: D1Database,
  business: BookableBusiness,
  service: Service,
  date: string,
): Promise<number[]> {
  const now = Date.now();
  const today = localDate(now, business.timezone);
  if (!isDate(date) || date < today || date > addDays(today, MAX_DAYS_AHEAD)) return [];

  const hours = await db
    .prepare(
      `SELECT open_min AS openMin, close_min AS closeMin
       FROM opening_hours WHERE business_id = ? AND weekday = ?`,
    )
    .bind(business.id, weekdayOf(date))
    .first<{ openMin: number; closeMin: number }>();
  if (!hours) return [];

  const lastStart = hours.closeMin - service.durationMin;
  const candidates = localTimes(
    date,
    hours.openMin,
    lastStart,
    SLOT_STEP_MIN,
    business.timezone,
  ).filter((start) => start > now);
  const first = candidates[0];
  const final = candidates.at(-1);
  if (first === undefined || final === undefined) return [];

  const durationMs = service.durationMin * 60_000;
  const { results: taken } = await db
    .prepare(
      `SELECT starts_at AS startsAt, ends_at AS endsAt FROM bookings
       WHERE business_id = ? AND status = 'confirmed' AND starts_at < ? AND ends_at > ?`,
    )
    .bind(business.id, final + durationMs, first)
    .all<{ startsAt: number; endsAt: number }>();

  return candidates.filter(
    (start) =>
      !taken.some((booking) => booking.startsAt < start + durationMs && booking.endsAt > start),
  );
}

/** Saves a booking and returns the customer's private token, or null if the time is gone. */
export async function createBooking(
  db: D1Database,
  business: BookableBusiness,
  service: Service,
  input: BookingInput,
): Promise<string | null> {
  const date = localDate(input.startsAt, business.timezone);
  const slots = await listSlots(db, business, service, date);
  if (!slots.includes(input.startsAt)) return null;

  const token = randomToken();
  const endsAt = input.startsAt + service.durationMin * 60_000;
  // Someone else may have booked since the check above. SQLite runs one write
  // at a time, so checking for an overlap inside the INSERT closes that gap.
  const { meta } = await db
    .prepare(
      `INSERT INTO bookings (id, business_id, service_id, service_name, price_cents,
         customer_name, customer_email, starts_at, ends_at, token_hash, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11
       WHERE NOT EXISTS (
         SELECT 1 FROM bookings
         WHERE business_id = ?2 AND status = 'confirmed' AND starts_at < ?9 AND ends_at > ?8
       )`,
    )
    .bind(
      crypto.randomUUID(),
      business.id,
      service.id,
      service.name,
      service.priceCents,
      input.name,
      input.email,
      input.startsAt,
      endsAt,
      await sha256(token),
      Date.now(),
    )
    .run();
  return meta.changes ? token : null;
}

export async function findCustomerBooking(
  db: D1Database,
  token: string,
): Promise<CustomerBooking | null> {
  return db
    .prepare(
      `SELECT b.name AS businessName, b.slug AS businessSlug, b.timezone,
              k.service_name AS serviceName, k.price_cents AS priceCents,
              k.starts_at AS startsAt, k.ends_at AS endsAt, k.status
       FROM bookings k JOIN businesses b ON b.id = k.business_id
       WHERE k.token_hash = ?`,
    )
    .bind(await sha256(token))
    .first<CustomerBooking>();
}

/** Cancels an upcoming booking. Returns false if it has started or was already cancelled. */
export async function cancelByToken(db: D1Database, token: string): Promise<boolean> {
  const { meta } = await db
    .prepare(
      `UPDATE bookings SET status = 'cancelled'
       WHERE token_hash = ? AND status = 'confirmed' AND starts_at > ?`,
    )
    .bind(await sha256(token), Date.now())
    .run();
  return meta.changes > 0;
}
