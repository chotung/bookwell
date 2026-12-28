const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

/** The wall-clock time in a zone, encoded as if it were UTC. */
function wallClock(utc: number, timezone: string): number {
  const parts: Record<string, number> = {};
  for (const { type, value } of formatterFor(timezone).formatToParts(utc)) {
    parts[type] = Number(value);
  }
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0 } = parts;
  return Date.UTC(year, month - 1, day, hour, minute);
}

/**
 * Converts a local date and minutes after midnight to UTC milliseconds.
 * Returns null for times skipped when clocks go forward. When clocks go back
 * and a time happens twice, returns the first one.
 */
export function localToUtc(date: string, minutes: number, timezone: string): number | null {
  const target = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  // Offsets a day either side cover any clock change near the target.
  const offsets = [-1, 1].map((days) => {
    const probe = target + days * 24 * 60 * 60_000;
    return wallClock(probe, timezone) - probe;
  });
  const matches = offsets
    .map((offset) => target - offset)
    .filter((utc) => wallClock(utc, timezone) === target);
  return matches.length ? Math.min(...matches) : null;
}

/** UTC times for every `step` minutes from `first` to `last` on a local date. */
export function localTimes(
  date: string,
  first: number,
  last: number,
  step: number,
  timezone: string,
): number[] {
  const minutes: number[] = [];
  for (let minute = first; minute <= last; minute += step) minutes.push(minute);
  const end = minutes.at(-1);
  if (end === undefined) return [];

  // Zone lookups are slow, and the free plan allows 10 ms of CPU per request.
  // If both ends are the expected distance apart, clocks didn't change between them.
  const start = localToUtc(date, first, timezone);
  const finish = localToUtc(date, end, timezone);
  if (start !== null && finish !== null && finish - start === (end - first) * 60_000) {
    return minutes.map((minute) => start + (minute - first) * 60_000);
  }
  return minutes
    .map((minute) => localToUtc(date, minute, timezone))
    .filter((time) => time !== null);
}

export function localDate(utc: number, timezone: string): string {
  return new Date(wallClock(utc, timezone)).toISOString().slice(0, 10);
}

/** The first moment of a local date. A few zones change clocks at midnight, so it can be 1:00. */
export function startOfDay(date: string, timezone: string): number {
  for (let minutes = 0; minutes <= 180; minutes += 15) {
    const utc = localToUtc(date, minutes, timezone);
    if (utc !== null) return utc;
  }
  throw new Error(`No start of day for ${date} in ${timezone}`);
}
