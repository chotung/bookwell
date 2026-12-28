import type { ReactNode } from "react";
import { Link } from "react-router";

const REPO = "https://github.com/chotung/slotfern";

export function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <title>Privacy policy | Slotfern</title>
      <Link to="/" className="font-semibold text-green-900">
        Slotfern
      </Link>
      <h1 className="mt-6 text-3xl font-semibold">Privacy policy</h1>
      <p className="mt-2 text-stone-600">Last updated December 28, 2026</p>
      <p className="mt-6">
        Slotfern is a personal project that lets small businesses take bookings online. This page
        explains what it stores and why.
      </p>

      <Section title="If you run a business on Slotfern">
        <p>
          When you sign in with Google, Google sends Slotfern your name, email address, Google
          account ID and basic profile details, such as a link to your photo. Slotfern keeps only
          the name, email address and account ID. It uses them to create your account and sign you
          in. It never gets your password or access to your email, files or contacts.
        </p>
        <p>
          Your name is also used to fill in your first business name and booking link. Anyone with
          the link can see these, and you can change both under Settings.
        </p>
        <p>
          Slotfern also stores the business details, services and opening hours you enter, which
          appear on your booking page.
        </p>
      </Section>

      <Section title="If you book an appointment">
        <p>
          Slotfern stores the name and email address you enter and your appointment details. The
          business you book with can see them, so it can provide your appointment and contact you.
        </p>
      </Section>

      <Section title="Cookies and logs">
        <p>
          Slotfern uses cookies only to sign business owners in. There are no advertising or
          tracking cookies. Your IP address is used to limit repeated requests. The hosting
          provider, Cloudflare, also keeps technical logs of requests for a limited time.
        </p>
      </Section>

      <Section title="Who can see your information">
        <p>
          Slotfern doesn't sell your information or use it for advertising. It's stored with
          Cloudflare, which hosts the app and database. The person who runs Slotfern can access it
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
          ask for a booking to be removed sooner, use the link under Questions.
        </p>
      </Section>

      <Section title="Questions">
        <p>
          <a href={`${REPO}/issues`} className="underline">
            Open an issue on GitHub
          </a>{" "}
          and ask for a private way to get in touch. Issues are public, so please don't include
          personal details or your booking link.
        </p>
      </Section>

      <Section title="Before you rely on Slotfern">
        <p>
          Slotfern is a free demonstration project, provided as is and without any guarantee. It may
          change or shut down at any time. It takes no payments, and appointments are between the
          customer and the business. Please don't enter health details or other sensitive
          information. It isn't meant for children under 13.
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
