-- Service details are copied onto the booking, so later edits don't rewrite history.
CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  service_id TEXT NOT NULL REFERENCES services (id),
  service_name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  -- SHA-256 of the token in the customer's private link.
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  CHECK (starts_at < ends_at)
);
CREATE INDEX bookings_schedule ON bookings (business_id, status, starts_at);
