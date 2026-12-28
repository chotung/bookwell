import { useState } from "react";
import {
  BOOKING_VIEWS,
  type BookingSummary,
  type BookingView,
  type OwnerBooking,
  type OwnerBookings,
} from "../../shared/types";
import { api, errorMessage } from "../api";
import { Button, ErrorNote, Loading } from "../components/ui";
import { formatDay, formatPrice, formatTime } from "../format";
import { useApi } from "../useApi";
import { useDashboard } from "./Dashboard";

const viewNames: Record<BookingView, string> = {
  upcoming: "Upcoming",
  past: "Past",
  cancelled: "Cancelled",
};

const emptyText: Record<BookingView, string> = {
  upcoming: "No upcoming bookings. Share your booking page to get your first one.",
  past: "Finished appointments will show up here.",
  cancelled: "No cancelled bookings.",
};

export function Bookings() {
  const { me } = useDashboard();
  const { timezone } = me.business;
  const [view, setView] = useState<BookingView>("upcoming");
  const [page, setPage] = useState(0);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const list = useApi<OwnerBookings>(`/bookings?view=${view}&page=${page}`);
  const summary = useApi<BookingSummary>("/bookings/summary");

  async function cancel(booking: OwnerBooking) {
    const question = `Cancel ${booking.customerName}'s booking? They won't be told automatically, so please email them at ${booking.customerEmail}.`;
    if (!window.confirm(question)) return;
    setCancelError(null);
    try {
      await api(`/bookings/${booking.id}/cancel`, "POST");
    } catch (error) {
      setCancelError(errorMessage(error));
    }
    list.reload();
    summary.reload();
  }

  return (
    <section>
      <h2 className="sr-only">Bookings</h2>
      {summary.data && (
        <dl className="grid grid-cols-3 gap-2 sm:gap-4">
          <Stat label="Today" value={summary.data.today} />
          <Stat label="Next 7 days" value={summary.data.nextSevenDays} />
          <Stat
            label="Booked value"
            value={
              summary.data.upcomingValueCents ? formatPrice(summary.data.upcomingValueCents) : "$0"
            }
          />
        </dl>
      )}
      <fieldset className="mt-8 flex gap-2">
        <legend className="sr-only">Show</legend>
        {BOOKING_VIEWS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={item === view}
            onClick={() => {
              setView(item);
              setPage(0);
            }}
            className="min-h-11 rounded-full px-4 font-medium text-stone-700 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-green-800 aria-pressed:bg-green-900 aria-pressed:text-white"
          >
            {viewNames[item]}
          </button>
        ))}
      </fieldset>
      {cancelError && <ErrorNote>{cancelError}</ErrorNote>}
      {list.error ? (
        <ErrorNote>{errorMessage(list.error)}</ErrorNote>
      ) : !list.data ? (
        <Loading />
      ) : list.data.bookings.length === 0 ? (
        <p className="mt-6 text-stone-600">{emptyText[view]}</p>
      ) : (
        <BookingList
          bookings={list.data.bookings}
          timezone={timezone}
          onCancel={view === "upcoming" ? cancel : undefined}
        />
      )}
      {(page > 0 || list.data?.hasMore) && (
        <div className="mt-6 flex gap-2">
          <Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={!list.data?.hasMore}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200 sm:p-5">
      <dt className="text-sm text-stone-600 sm:text-base">{label}</dt>
      <dd className="mt-1 text-xl font-semibold sm:text-3xl">{value}</dd>
    </div>
  );
}

function BookingList(props: {
  bookings: OwnerBooking[];
  timezone: string;
  onCancel?: (booking: OwnerBooking) => void;
}) {
  const { bookings, timezone, onCancel } = props;
  const days = Map.groupBy(bookings, (booking) => formatDay(booking.startsAt, timezone));
  return [...days].map(([day, items]) => (
    <section key={day} className="mt-6">
      <h3 className="font-semibold">{day}</h3>
      <ul className="mt-2 divide-y divide-stone-200 border-y border-stone-200">
        {items.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
            <p className="w-44 font-medium">
              {formatTime(booking.startsAt, timezone)} to {formatTime(booking.endsAt, timezone)}
            </p>
            <div className="min-w-0 flex-1 basis-56">
              <p className="break-words">
                {booking.customerName}, {booking.serviceName}
              </p>
              <a
                href={`mailto:${booking.customerEmail}`}
                className="break-all text-stone-600 underline"
              >
                {booking.customerEmail}
              </a>
            </div>
            {onCancel && booking.startsAt > Date.now() && (
              <Button
                variant="danger"
                aria-label={`Cancel ${booking.customerName}'s booking`}
                onClick={() => onCancel(booking)}
              >
                Cancel
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  ));
}
