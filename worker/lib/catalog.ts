import type { OpeningHours, Service } from "../../shared/types";

export async function listServices(db: D1Database, businessId: string): Promise<Service[]> {
  const { results } = await db
    .prepare(
      `SELECT id, name, duration_min AS durationMin, price_cents AS priceCents
       FROM services WHERE business_id = ? AND archived = 0 ORDER BY created_at, id`,
    )
    .bind(businessId)
    .all<Service>();
  return results;
}

export async function listHours(db: D1Database, businessId: string): Promise<OpeningHours[]> {
  const { results } = await db
    .prepare(
      `SELECT weekday, open_min AS openMin, close_min AS closeMin
       FROM opening_hours WHERE business_id = ? ORDER BY weekday`,
    )
    .bind(businessId)
    .all<OpeningHours>();
  return results;
}
