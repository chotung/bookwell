import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

function isTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Enter a service name").max(80, "Use a shorter service name"),
  durationMin: z
    .number()
    .int()
    .min(15, "Services must last at least 15 minutes")
    .max(480, "Services can last 8 hours at most")
    .multipleOf(15, "Use a duration in steps of 15 minutes"),
  priceCents: z.number().int().min(0, "Enter a valid price").max(10_000_000, "Enter a lower price"),
});

const hoursSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    openMin: z.number().int().min(0).max(1440).multipleOf(15, "Use times in steps of 15 minutes"),
    closeMin: z.number().int().min(0).max(1440).multipleOf(15, "Use times in steps of 15 minutes"),
  })
  .refine((day) => day.openMin < day.closeMin, "Closing time must be after opening time");

export const businessSchema = z.object({
  name: z.string().trim().min(1, "Enter a business name").max(80, "Use a shorter business name"),
  slug: z
    .string()
    .min(3, "Use at least 3 characters in your link")
    .max(40, "Use at most 40 characters in your link")
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "Use only lowercase letters, numbers and dashes in your link",
    ),
  timezone: z.string().refine(isTimezone, "Choose a valid time zone"),
  hours: z
    .array(hoursSchema)
    .max(7)
    .refine((days) => new Set(days.map((day) => day.weekday)).size === days.length, {
      message: "Each day can only appear once",
    }),
});

export const bookingSchema = z.object({
  serviceId: z.string(),
  startsAt: z.number().int().min(0).max(8_640_000_000_000_000),
  name: z.string().trim().min(1, "Enter your name").max(80, "Use a shorter name"),
  email: z.email("Enter a valid email address").max(254),
});

/** Parses a JSON body, turning bad input into a 400 with a readable message. */
export async function readBody<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  if (parsed.success) return parsed.data;
  throw new HTTPException(400, { message: parsed.error.issues[0]?.message ?? "Invalid request" });
}
