import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { addDays, weekdayOf } from "../../shared/dates";
import type { BookingInput, PublicBusiness, Service } from "../../shared/types";
import { ApiError, api, errorMessage } from "../api";
import { Button, ErrorNote, Field, inputStyles, Loading } from "../components/ui";
import { formatDay, formatDuration, formatPrice, formatTime, formatZone } from "../format";
import { useApi } from "../useApi";

const choice =
  "min-h-11 cursor-pointer rounded-lg border border-stone-300 bg-white hover:border-green-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-transparent disabled:text-stone-500 aria-pressed:border-green-900 aria-pressed:bg-green-900 aria-pressed:text-white";

export function Book() {
  const { slug = "" } = useParams();
  const base = `/public/businesses/${encodeURIComponent(slug)}`;
  const { data: business, error } = useApi<PublicBusiness>(base);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      {error ? (
        <ErrorNote>{errorMessage(error)}</ErrorNote>
      ) : business ? (
        <BookingFlow base={base} business={business} />
      ) : (
        <Loading />
      )}
    </main>
  );
}

function BookingFlow({ base, business }: { base: string; business: PublicBusiness }) {
  const [service, setService] = useState<Service | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);

  return (
    <>
      <title>{`Book with ${business.name}`}</title>
      <h1 className="text-3xl font-semibold">{business.name}</h1>
      <p className="mt-2 text-stone-600">
        Times are shown in {formatZone(business.timezone)} time.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Choose a service</h2>
        {business.services.length === 0 && (
          <p className="mt-2 text-stone-600">This business isn't taking bookings yet.</p>
        )}
        <div className="mt-3 grid gap-2">
          {business.services.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === service?.id}
              onClick={() => {
                setService(item);
                setSlot(null);
              }}
              className={`${choice} flex flex-wrap items-center justify-between gap-x-4 px-4 py-3 text-left`}
            >
              <span className="font-medium">{item.name}</span>
              <span>
                {formatDuration(item.durationMin)}, {formatPrice(item.priceCents)}
              </span>
            </button>
          ))}
        </div>
      </section>

      {service && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Choose a day</h2>
          <DayPicker
            business={business}
            selected={date}
            onSelect={(day) => {
              setDate(day);
              setSlot(null);
            }}
          />
        </section>
      )}

      {service && date && (
        <SlotSection
          key={`${service.id}-${date}`}
          base={base}
          business={business}
          service={service}
          date={date}
          slot={slot}
          onSelect={setSlot}
        />
      )}
    </>
  );
}

function DayPicker(props: {
  business: PublicBusiness;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const { business, selected, onSelect } = props;
  const [week, setWeek] = useState(0);
  const lastWeek = Math.floor(business.maxDaysAhead / 7);
  const days = Array.from({ length: 7 }, (_, index) => week * 7 + index)
    .filter((offset) => offset <= business.maxDaysAhead)
    .map((offset) => addDays(business.today, offset));
  const label = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
      new Date(`${date}T00:00:00Z`),
    );

  return (
    <>
      <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
        {days.map((date) => {
          const open = business.openWeekdays.includes(weekdayOf(date));
          const name = label(date, { weekday: "long", month: "long", day: "numeric" });
          return (
            <button
              key={date}
              type="button"
              disabled={!open}
              aria-pressed={date === selected}
              aria-label={open ? name : `${name}, closed`}
              onClick={() => onSelect(date)}
              className={`${choice} py-2 text-center`}
            >
              <span className="block text-sm">{label(date, { weekday: "short" })}</span>
              <span className="block font-medium">
                {label(date, { month: "short", day: "numeric" })}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" disabled={week === 0} onClick={() => setWeek(week - 1)}>
          Earlier
        </Button>
        <Button variant="secondary" disabled={week === lastWeek} onClick={() => setWeek(week + 1)}>
          Later
        </Button>
      </div>
    </>
  );
}

function SlotSection(props: {
  base: string;
  business: PublicBusiness;
  service: Service;
  date: string;
  slot: number | null;
  onSelect: (slot: number | null) => void;
}) {
  const { base, business, service, date, slot, onSelect } = props;
  const query = new URLSearchParams({ service: service.id, date });
  const { data: slots, error: loadError, reload } = useApi<number[]>(`${base}/slots?${query}`);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();
  const details = useRef<HTMLFormElement>(null);

  // On a phone the form opens below the list of times, out of sight.
  useEffect(() => {
    if (slot !== null) details.current?.scrollIntoView({ block: "nearest" });
  }, [slot]);

  async function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (slot === null) return;
    const form = new FormData(event.currentTarget);
    const input: BookingInput = {
      serviceId: service.id,
      startsAt: slot,
      name: String(form.get("name")),
      email: String(form.get("email")),
    };
    setSaving(true);
    setError(null);
    try {
      const { token } = await api<{ token: string }>(`${base}/bookings`, "POST", input);
      navigate(`/booking/${token}`);
    } catch (error) {
      setError(errorMessage(error));
      setSaving(false);
      if (error instanceof ApiError && error.status === 409) {
        onSelect(null);
        reload();
      }
    }
  }

  if (loadError) return <ErrorNote>{errorMessage(loadError)}</ErrorNote>;
  if (!slots) return <Loading />;

  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">Choose a time</h2>
      {error && (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      {slots.length === 0 && (
        <p className="mt-2 text-stone-600">No free times on this day. Please try another.</p>
      )}
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {slots.map((time) => (
          <button
            key={time}
            type="button"
            aria-pressed={time === slot}
            onClick={() => onSelect(time)}
            className={choice}
          >
            {formatTime(time, business.timezone)}
          </button>
        ))}
      </div>
      {slot !== null && (
        <form ref={details} onSubmit={book} className="mt-8 scroll-m-4 space-y-4">
          <h2 className="text-lg font-semibold">Your details</h2>
          <p>
            {service.name} on {formatDay(slot, business.timezone)} at{" "}
            {formatTime(slot, business.timezone)}
          </p>
          <Field label="Name">
            <input
              name="name"
              required
              maxLength={80}
              autoComplete="name"
              className={inputStyles}
            />
          </Field>
          <Field label="Email">
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              className={inputStyles}
            />
          </Field>
          <p className="text-stone-600">
            {business.name} will see these details. Read the{" "}
            <Link to="/privacy" target="_blank" className="underline">
              privacy policy
            </Link>
            .
          </p>
          <Button type="submit" disabled={saving}>
            Book appointment
          </Button>
        </form>
      )}
    </section>
  );
}
