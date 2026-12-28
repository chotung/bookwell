import type { Owner } from "../types";
import { randomToken, sha256 } from "./crypto";

export const SESSION_DAYS = 30;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;

const SAMPLE_SERVICES = [
  { name: "Consultation", durationMin: 30, priceCents: 0 },
  { name: "Standard appointment", durationMin: 60, priceCents: 7500 },
  { name: "Extended appointment", durationMin: 90, priceCents: 11000 },
];
const WEEKDAYS = [1, 2, 3, 4, 5];

export interface Profile {
  sub: string;
  email: string;
  name: string;
}

function makeSlug(name: string): string {
  const base = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `${base || "business"}-${crypto.randomUUID().slice(0, 6)}`;
}

/** Returns the user's ID, creating their account and business on first sign-in. */
export async function findOrCreateUser(db: D1Database, profile: Profile): Promise<string> {
  const now = Date.now();
  const businessId = crypto.randomUUID();
  const businessName = `${profile.name}'s business`;
  // Both inserts are no-ops for a returning user, and the batch is one
  // transaction, so two simultaneous first sign-ins still create one account.
  // The samples select from the new business ID, so they're skipped too when
  // the business already existed.
  await db.batch([
    db
      .prepare(
        `INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email, name = excluded.name`,
      )
      .bind(crypto.randomUUID(), profile.sub, profile.email, profile.name, now),
    db
      .prepare(
        `INSERT INTO businesses (id, owner_id, slug, name, timezone, created_at)
         SELECT ?, id, ?, ?, 'America/New_York', ? FROM users WHERE google_sub = ?
         ON CONFLICT (owner_id) DO NOTHING`,
      )
      .bind(businessId, makeSlug(profile.name), businessName, now, profile.sub),
    ...SAMPLE_SERVICES.map((service, index) =>
      db
        .prepare(
          `INSERT INTO services (id, business_id, name, duration_min, price_cents, created_at)
           SELECT ?, id, ?, ?, ?, ? FROM businesses WHERE id = ?`,
        )
        .bind(
          crypto.randomUUID(),
          service.name,
          service.durationMin,
          service.priceCents,
          now + index, // keeps them in this order
          businessId,
        ),
    ),
    ...WEEKDAYS.map((weekday) =>
      db
        .prepare(
          `INSERT INTO opening_hours (business_id, weekday, open_min, close_min)
           SELECT id, ?, 540, 1020 FROM businesses WHERE id = ?`,
        )
        .bind(weekday, businessId),
    ),
  ]);
  const user = await db
    .prepare("SELECT id FROM users WHERE google_sub = ?")
    .bind(profile.sub)
    .first<{ id: string }>();
  if (!user) throw new Error("User missing after insert");
  return user.id;
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomToken();
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(await sha256(token), userId, Date.now() + SESSION_MS)
    .run();
  return token;
}

export async function findOwner(db: D1Database, token: string): Promise<Owner | null> {
  return db
    .prepare(
      `SELECT u.id AS userId, u.email, u.name, b.id AS businessId, b.slug,
              b.name AS businessName, b.timezone
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       JOIN businesses b ON b.owner_id = u.id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(await sha256(token), Date.now())
    .first<Owner>();
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await db
    .prepare("DELETE FROM sessions WHERE token_hash = ?")
    .bind(await sha256(token))
    .run();
}

export async function deleteExpiredSessions(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(Date.now()).run();
}

/** Deletes an owner's account. Their sessions, business and its bookings go with it. */
export async function deleteUser(db: D1Database, userId: string): Promise<void> {
  await db.prepare("DELETE FROM users WHERE id = ?").bind(userId).run();
}
