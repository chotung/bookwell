import { type FormEvent, useState } from "react";
import type { Service, ServiceInput } from "../../shared/types";
import { api, errorMessage } from "../api";
import { Button, ErrorNote, Field, inputStyles, Loading } from "../components/ui";
import { formatDuration, formatPrice } from "../format";
import { useApi } from "../useApi";

const DURATIONS = Array.from({ length: 32 }, (_, index) => (index + 1) * 15);

export function Services() {
  const { data: services, error, reload } = useApi<Service[]>("/services");
  const [editing, setEditing] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  if (error) return <ErrorNote>{errorMessage(error)}</ErrorNote>;
  if (!services) return <Loading />;

  const finish = () => {
    setEditing(null);
    reload();
  };

  async function remove(service: Service) {
    if (!window.confirm(`Remove ${service.name}? Existing bookings will stay.`)) return;
    try {
      setRemoveError(null);
      await api(`/services/${service.id}`, "DELETE");
      reload();
    } catch (error) {
      setRemoveError(errorMessage(error));
    }
  }

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold">Services</h2>
        {editing !== "new" && <Button onClick={() => setEditing("new")}>Add service</Button>}
      </div>
      {removeError && <ErrorNote>{removeError}</ErrorNote>}
      {editing === "new" && <ServiceForm onDone={finish} onCancel={() => setEditing(null)} />}
      {services.length === 0 && editing !== "new" && (
        <p className="mt-6 text-stone-600">
          No services yet. Add one so customers have something to book.
        </p>
      )}
      <ul className="mt-6 divide-y divide-stone-200 border-y border-stone-200">
        {services.map((service) => (
          <li key={service.id} className="py-4">
            {editing === service.id ? (
              <ServiceForm service={service} onDone={finish} onCancel={() => setEditing(null)} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{service.name}</p>
                  <p className="text-stone-600">
                    {formatDuration(service.durationMin)}, {formatPrice(service.priceCents)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    aria-label={`Edit ${service.name}`}
                    onClick={() => setEditing(service.id)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="danger"
                    aria-label={`Remove ${service.name}`}
                    onClick={() => remove(service)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ServiceForm(props: { service?: Service; onDone: () => void; onCancel: () => void }) {
  const { service, onDone, onCancel } = props;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: ServiceInput = {
      name: String(form.get("name")),
      durationMin: Number(form.get("duration")),
      priceCents: Math.round(Number(form.get("price")) * 100),
    };
    setSaving(true);
    setError(null);
    try {
      if (service) await api(`/services/${service.id}`, "PUT", input);
      else await api("/services", "POST", input);
      onDone();
    } catch (error) {
      setError(errorMessage(error));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="my-4 space-y-4 rounded-xl bg-white p-4 ring-1 ring-stone-200">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <Field label="Name">
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={service?.name}
            className={inputStyles}
          />
        </Field>
        <Field label="Duration">
          <select name="duration" defaultValue={service?.durationMin ?? 60} className={inputStyles}>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatDuration(minutes)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Price (USD)">
          <input
            name="price"
            type="number"
            required
            min={0}
            step="0.01"
            defaultValue={service ? service.priceCents / 100 : undefined}
            className={inputStyles}
          />
        </Field>
      </div>
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {service ? "Save service" : "Add service"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
