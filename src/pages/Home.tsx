import { Link, useSearchParams } from "react-router";
import { buttonStyles, ErrorNote } from "../components/ui";

export function Home() {
  const [params] = useSearchParams();
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 sm:py-28">
      <p className="font-semibold text-green-900">Slotfern</p>
      <h1 className="mt-6 text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
        Let customers book you online
      </h1>
      <p className="mt-6 max-w-xl text-lg text-stone-600">
        Set your services and opening hours, share one link, and see every appointment in one place.
        No double bookings.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <a href="/api/auth/google" className={buttonStyles.primary}>
          Continue with Google
        </a>
        {import.meta.env.DEV && (
          <a href="/api/auth/dev" className={buttonStyles.secondary}>
            Dev sign-in
          </a>
        )}
      </div>
      {params.has("error") && (
        <div className="mt-6">
          <ErrorNote>Google sign-in didn't finish. Please try again.</ErrorNote>
        </div>
      )}
      <footer className="mt-16 text-stone-600">
        <Link to="/privacy" className="underline">
          Privacy policy
        </Link>
      </footer>
    </main>
  );
}
