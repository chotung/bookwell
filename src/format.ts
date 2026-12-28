export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatPrice = (cents: number) => (cents === 0 ? "Free" : money.format(cents / 100));

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(" ");
}

/** 540 becomes "9:00 AM", and 1440 becomes "Midnight". */
export function formatMinutes(minutes: number): string {
  if (minutes === 1440) return "Midnight";
  const hour = Math.floor(minutes / 60);
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${suffix}`;
}

export const formatTime = (time: number, timezone: string) =>
  new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: timezone }).format(time);

export const formatDay = (time: number, timezone: string) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: timezone,
  }).format(time);

export const formatZone = (timezone: string) => timezone.replaceAll("_", " ");
