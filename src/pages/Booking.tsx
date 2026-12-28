import { useState } from "react";
import { Link, useParams } from "react-router";
import type { CustomerBooking } from "../../shared/types";
import { api, errorMessage } from "../api";
import { Button, ErrorNote, Loading } from "../components/ui";
import { formatDay, formatPrice, formatTime, formatZone } from "../format";
import { useApi } from "../useApi";

export function Booking() {
  const { token = "" } = useParams();
  const path = `/public/bookings/${encodeURIComponent(token)}`;
  const { data: booking, error: loadError, reload } = useApi<CustomerBooking>(path);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function cancel() {
    if (!window.confirm("Cancel this appointment?")) return;
    setError(null);
    try {
      await api(`${path}/cancel`, "POST");
    } catch (error) {
      setError(errorMessage(error));
    }
    reload();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setError("Couldn't copy the link. Please copy it from the address bar.");
    }
  }

  if (loadError) {
    return (
      <main className="mx-auto max-w-xl px-4 py-10">
        <ErrorNote>{errorMessage(loadError)}</ErrorNote>
      </main>
    );
  }
  if (!booking) return <Loading />;

  const cancelled = booking.status === "cancelled";
  const upcoming = !cancelled && booking.startsAt > Date.now();

  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <title>{`Your booking with ${booking.businessName}`}</title>
      <h1 className="text-3xl font-semibold">
        {cancelled ? "Booking cancelled" : upcoming ? "You're booked" : "Past booking"}
      </h1>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 rounded-xl bg-white p-5 ring-1 ring-stone-200">
        <dt className="text-stone-600">With</dt>
        <dd>{booking.businessName}</dd>
        <dt className="text-stone-600">Service</dt>
        <dd>
          {booking.serviceName}, {formatPrice(booking.priceCents)}
        </dd>
        <dt className="text-stone-600">Day</dt>
        <dd>{formatDay(booking.startsAt, booking.timezone)}</dd>
        <dt className="text-stone-600">Time</dt>
        <dd>
          {formatTime(booking.startsAt, booking.timezone)} to{" "}
          {formatTime(booking.endsAt, booking.timezone)} ({formatZone(booking.timezone)})
        </dd>
      </dl>
      {error && (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {upcoming && (
        <>
          <p className="mt-6">
            Save this page's link. It's the only way to view or cancel your booking, and anyone who
            has it can cancel.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={copyLink}>{copied ? "Link copied" : "Copy link"}</Button>
            <Button variant="danger" onClick={cancel}>
              Cancel booking
            </Button>
          </div>
        </>
      )}
      <Link to={`/b/${booking.businessSlug}`} className="mt-8 inline-block underline">
        Book another appointment
      </Link>
    </main>
  );
}
