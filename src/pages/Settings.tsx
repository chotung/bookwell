import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import type { BusinessInput, OpeningHours } from "../../shared/types";
import { api, errorMessage } from "../api";
import { Button, ErrorNote, Field, inputStyles, Loading } from "../components/ui";
import { formatMinutes, WEEKDAYS } from "../format";
import { useApi } from "../useApi";
import { useDashboard } from "./Dashboard";

const QUARTER_HOURS = Array.from({ length: 97 }, (_, index) => index * 15);

export function Settings() {
  const { data, error } = useApi<BusinessInput>("/business");
  if (error) return <ErrorNote>{errorMessage(error)}</ErrorNote>;
  if (!data) return <Loading />;
  return (
    <>
      <SettingsForm initial={data} />
      <DeleteAccount />
    </>
  );
}

function SettingsForm({ initial }: { initial: BusinessInput }) {
  const { reloadMe } = useDashboard();
  const [form, setForm] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const timezones = [...new Set([form.timezone, ...Intl.supportedValuesOf("timeZone")])];

  function change(update: Partial<BusinessInput>) {
    setForm((current) => ({ ...current, ...update }));
    setStatus("idle");
  }

  function setDay(weekday: number, day: OpeningHours | null) {
    const others = form.hours.filter((item) => item.weekday !== weekday);
    change({ hours: day ? [...others, day] : others });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setError(null);
    try {
      setForm(await api<BusinessInput>("/business", "PUT", form));
      setStatus("saved");
      reloadMe();
    } catch (error) {
      setError(errorMessage(error));
      setStatus("idle");
    }
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-6">
      <h2 className="text-xl font-semibold">Settings</h2>
      <Field label="Business name">
        <input
          required
          maxLength={80}
          value={form.name}
          onChange={(event) => change({ name: event.target.value })}
          className={inputStyles}
        />
      </Field>
      <Field label={`Booking link: ${window.location.host}/b/`}>
        <input
          required
          minLength={3}
          maxLength={40}
          value={form.slug}
          onChange={(event) => change({ slug: event.target.value.toLowerCase() })}
          className={inputStyles}
        />
      </Field>
      <Field label="Time zone">
        <select
          value={form.timezone}
          onChange={(event) => change({ timezone: event.target.value })}
          className={inputStyles}
        >
          {timezones.map((timezone) => (
            <option key={timezone} value={timezone}>
              {timezone.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend className="font-medium">Opening hours</legend>
        <ul className="mt-2 divide-y divide-stone-200">
          {WEEKDAYS.map((name, weekday) => (
            <DayRow
              key={name}
              name={name}
              day={form.hours.find((item) => item.weekday === weekday)}
              onChange={(day) => setDay(weekday, day && { ...day, weekday })}
            />
          ))}
        </ul>
      </fieldset>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={status === "saving"}>
          Save settings
        </Button>
        <p role="status" className="text-green-900">
          {status === "saved" && "Settings saved"}
        </p>
      </div>
    </form>
  );
}

function DayRow(props: {
  name: string;
  day: OpeningHours | undefined;
  onChange: (day: Omit<OpeningHours, "weekday"> | null) => void;
}) {
  const { name, day, onChange } = props;
  const select = `${inputStyles} mt-0 w-auto`;
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-3 py-2">
      <label className="flex min-h-11 w-32 items-center gap-3">
        <input
          type="checkbox"
          checked={Boolean(day)}
          onChange={(event) =>
            onChange(event.target.checked ? { openMin: 540, closeMin: 1020 } : null)
          }
          className="size-5 accent-green-900"
        />
        {name}
      </label>
      {day ? (
        <div className="flex items-center gap-2">
          <select
            aria-label={`${name} opening time`}
            value={day.openMin}
            onChange={(event) => onChange({ ...day, openMin: Number(event.target.value) })}
            className={select}
          >
            {QUARTER_HOURS.slice(0, -1).map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatMinutes(minutes)}
              </option>
            ))}
          </select>
          to
          <select
            aria-label={`${name} closing time`}
            value={day.closeMin}
            onChange={(event) => onChange({ ...day, closeMin: Number(event.target.value) })}
            className={select}
          >
            {QUARTER_HOURS.slice(1).map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatMinutes(minutes)}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <span className="text-stone-600">Closed</span>
      )}
    </li>
  );
}

function DeleteAccount() {
  const { me } = useDashboard();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    const typed = window.prompt(
      `This permanently deletes your account, your business and all of its bookings. Customers won't be told. Type "${me.business.name}" to confirm.`,
    );
    if (typed === null) return;
    if (typed.trim() !== me.business.name) {
      setError("That didn't match your business name, so nothing was deleted.");
      return;
    }
    try {
      await api("/me", "DELETE");
      navigate("/");
    } catch (error) {
      setError(errorMessage(error));
    }
  }

  return (
    <section className="mt-12 max-w-xl space-y-3 border-t border-stone-300 pt-8">
      <h2 className="text-xl font-semibold">Delete account</h2>
      <p>Deletes your account, business and bookings. This can't be undone.</p>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Button variant="danger" onClick={remove} className="-ml-4">
        Delete account
      </Button>
    </section>
  );
}
