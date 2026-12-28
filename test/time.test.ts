import { describe, expect, it } from "vitest";
import { addDays, isDate, weekdayOf } from "../shared/dates";
import { localDate, localTimes, localToUtc } from "../worker/lib/time";

const iso = (date: string, minutes: number, timezone: string) => {
  const utc = localToUtc(date, minutes, timezone);
  return utc === null ? null : new Date(utc).toISOString();
};

describe("localToUtc", () => {
  it.each([
    ["2026-01-15", 540, "America/New_York", "2026-01-15T14:00:00.000Z"],
    ["2026-07-15", 540, "America/New_York", "2026-07-15T13:00:00.000Z"],
    ["2026-01-15", 540, "Asia/Kolkata", "2026-01-15T03:30:00.000Z"],
    ["2026-01-15", 0, "Pacific/Auckland", "2026-01-14T11:00:00.000Z"],
    ["2026-01-15", 540, "UTC", "2026-01-15T09:00:00.000Z"],
  ])("converts %s +%i in %s", (date, minutes, timezone, expected) => {
    expect(iso(date, minutes, timezone)).toBe(expected);
  });

  it("handles the day clocks go forward", () => {
    // New York skips 2:00 to 3:00 on 8 March 2026.
    expect(iso("2026-03-08", 105, "America/New_York")).toBe("2026-03-08T06:45:00.000Z");
    expect(iso("2026-03-08", 150, "America/New_York")).toBeNull();
    expect(iso("2026-03-08", 180, "America/New_York")).toBe("2026-03-08T07:00:00.000Z");
  });

  it("uses the first of a repeated time when clocks go back", () => {
    // New York repeats 1:00 to 2:00 on 1 November 2026.
    expect(iso("2026-11-01", 90, "America/New_York")).toBe("2026-11-01T05:30:00.000Z");
    expect(iso("2026-11-01", 540, "America/New_York")).toBe("2026-11-01T14:00:00.000Z");
  });
});

it("finds the local date on either side of UTC midnight", () => {
  const time = Date.parse("2026-01-15T03:00:00Z");
  expect(localDate(time, "America/New_York")).toBe("2026-01-14");
  expect(localDate(time, "Asia/Tokyo")).toBe("2026-01-15");
});

it("does calendar arithmetic and rejects impossible dates", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(weekdayOf("2026-01-15")).toBe(4);
  expect(isDate("2028-02-29")).toBe(true);
  expect(isDate("2026-02-30")).toBe(false);
  expect(isDate("tomorrow")).toBe(false);
});

it.each([
  ["an ordinary day", "2026-01-15", 97],
  ["the day clocks go forward", "2026-03-08", 93],
  ["the day clocks go back", "2026-11-01", 97],
])("lists the same times as converting one by one on %s", (_case, date, count) => {
  const zone = "America/New_York";
  const expected = Array.from({ length: 97 }, (_, index) => localToUtc(date, index * 15, zone));
  const times = localTimes(date, 0, 1440, 15, zone);
  expect(times).toEqual(expected.filter((time) => time !== null));
  expect(times).toHaveLength(count);
  expect(localTimes(date, 600, 540, 15, zone)).toEqual([]);
});
