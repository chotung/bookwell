import type { ReactNode } from "react";
import { Link } from "react-router";

const REPO = "https://github.com/chotung/bookwell";

export function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <title>Privacy policy | Bookwell</title>
      <Link to="/" className="font-semibold text-green-900">
        Bookwell
      </Link>
      <h1 className="mt-6 text-3xl font-semibold">Privacy policy</h1>
      <p className="mt-2 text-stone-600">Last updated December 28, 2026</p>
      <p className="mt-6">
        Bookwell is a personal project that lets small businesses take bookings online. This page
        explains what it stores and why.
      </p>

      <Section title="If you run a business on Bookwell">
        <p>
          When you sign in with Google, Bookwell receives your name, email address and Google
          account ID. It uses them only to create your account and sign you in. It can't see your
          password or anything else in your Google account.
        </p>
        <p>It also stores the business details, services and opening hours you enter.</p>
      </Section>

      <Section title="If you book an appointment">
        <p>
          Bookwell stores the name and email address you enter and your appointment details. The
          business you book with can see them, so it can provide your appointment and contact you.
        </p>
      </Section>

      <Section title="Cookies and logs">
        <p>
          Bookwell uses cookies only to sign business owners in. There are no advertising or
          tracking cookies. Your IP address is used to limit repeated requests. The hosting
          provider, Cloudflare, also keeps technical logs of requests for a limited time.
        </p>
      </Section>

      <Section title="Who can see your information">
        <p>
          Bookwell doesn't sell your information or use it for advertising. It's stored with
          Cloudflare, which hosts the app and database. The person who runs Bookwell can access it
          to keep the service working.
        </p>
      </Section>

      <Section title="Keeping and deleting it">
        <p>
          Business owners can delete their account at any time under Settings. This removes the
          account, the business and all of its bookings from the live database. Backups kept by
          Cloudflare expire on their own.
        </p>
        <p>
          Bookings, including cancelled ones, are kept until the business deletes its account. To
          ask for a booking to be removed sooner, contact the business or use the link below.
        </p>
      </Section>

      <Section title="Questions">
        <p>
          <a href={`${REPO}/issues`} className="underline">
            Open an issue on GitHub
          </a>
          . Issues are public, so please don't include personal details.
        </p>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
