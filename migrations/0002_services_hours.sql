-- Services are archived rather than deleted, because past bookings refer to them.
CREATE TABLE services (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at INTEGER NOT NULL
);
CREATE INDEX services_business ON services (business_id, archived);

-- One row per open day. Times are minutes after midnight in the business's time zone.
CREATE TABLE opening_hours (
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 is Sunday
  open_min INTEGER NOT NULL CHECK (open_min >= 0),
  close_min INTEGER NOT NULL CHECK (close_min <= 1440),
  PRIMARY KEY (business_id, weekday),
  CHECK (open_min < close_min)
);
