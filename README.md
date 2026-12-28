# Slotfern

Online booking for small service businesses. Owners set their services and hours, and customers book a free time from a public page, with no account needed.

- **Owners** sign in with Google and get a working business straight away, with sample services they can edit. The dashboard shows upcoming, past and cancelled bookings.
- **Customers** pick a service, day and time, then get a private link to view or cancel the booking.

## Stack

| Part     | Choice                                     |
| -------- | ------------------------------------------ |
| Frontend | React, TypeScript, Tailwind CSS, Vite      |
| API      | Hono on Cloudflare Workers                 |
| Database | Cloudflare D1 (SQLite)                     |
| Tests    | Vitest, running inside the Workers runtime |

The frontend, API and scheduled job ship as one Worker, so there is one thing to deploy and no server to look after.

## Run it locally

You need Node 22 or later. No Cloudflare or Google account is required.

```sh
npm install
cp .dev.vars.example .dev.vars
npm run db:migrate
npm run dev
```

Open http://localhost:5173 and choose **Dev sign-in**. That route exists only in development; the production build removes it.

| Command          | What it does                                 |
| ---------------- | -------------------------------------------- |
| `npm test`       | Runs the tests                               |
| `npm run lint`   | Checks formatting and code style             |
| `npm run build`  | Type-checks, then builds for production      |
| `npm run deploy` | Builds, applies database migrations, deploys |

## How it works

```
src/         React app
worker/      API: routes/ handle HTTP, lib/ holds the logic
shared/      Types and date helpers used by both
migrations/  Database schema
test/        Tests that call the API through HTTP
```

**No double bookings.** Services have different lengths, so a unique index on the start time isn't enough. The booking `INSERT` checks for any overlapping appointment in the same statement. SQLite runs one write at a time, so when two people pick the same time, only one succeeds. See `createBooking` in `worker/lib/bookings.ts`.

**Time zones.** Opening hours are stored as minutes after midnight in the business's own zone, and bookings as UTC. Conversion handles clock changes: skipped times are never offered, and a repeated hour is offered once.

**Security.** Sign-in uses the OAuth code flow with PKCE and a state check. Session and booking-link tokens are random, and only their hashes are stored. Every owner query filters by business. Writes must come from the site's own origin, and requests are rate limited.

## Deploy

1. Sign in with `npx wrangler login`.
2. Run `npx wrangler d1 create slotfern` and put the ID it prints in `wrangler.jsonc` as `database_id`.
3. In Google Cloud Console, create an OAuth client of type **Web application**. Set the redirect URI to `https://<your-worker-domain>/api/auth/google/callback`.
4. Run `npx wrangler secret put GOOGLE_CLIENT_ID`, then the same for `GOOGLE_CLIENT_SECRET`.
5. Run `npm run deploy`.
6. Publish the OAuth consent screen, so people other than your test users can sign in.

## Scaling

The app is built to fit Cloudflare's free plan, which at the time of writing allows 100,000 requests a day, 10 ms of CPU time per request, and 500 MB per database. Check the current [Workers](https://developers.cloudflare.com/workers/platform/limits/) and [D1](https://developers.cloudflare.com/d1/platform/limits/) limits before relying on these numbers.

In the order you'd likely need them:

1. **More traffic.** Move to the Workers paid plan. No code changes.
2. **Slow reads far from the database.** Turn on D1 read replication and use the Sessions API for booking pages. Keep the booking `INSERT` on the primary, where the overlap check is safe.
3. **Email confirmations, reminders and calendar sync.** Put this work on Cloudflare Queues, so a slow email provider can't hold up a booking.
4. **More data than one database holds.** Every booking belongs to one business, so give each business, or group of businesses, its own D1 database or a Durable Object with SQLite storage.
5. **Reporting or complex queries.** Move to Postgres through Hyperdrive. The SQL lives in `worker/`, so the frontend stays the same. Replace the overlap check with an exclusion constraint on a time range, because Postgres runs writes at the same time.

## Not included

Payments, email or text messages, calendar sync, and more than one staff calendar per business. Owners have to contact customers themselves when they cancel a booking.
