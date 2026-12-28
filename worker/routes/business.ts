import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { BusinessInput } from "../../shared/types";
import { listHours } from "../lib/catalog";
import { businessSchema, readBody } from "../lib/validate";
import { requireOwner } from "../middleware";
import type { AppEnv } from "../types";

export const business = new Hono<AppEnv>();
business.use(requireOwner);

business.get("/", async (c) => {
  const { businessId, businessName, slug, timezone } = c.var.owner;
  const hours = await listHours(c.env.DB, businessId);
  return c.json<BusinessInput>({ name: businessName, slug, timezone, hours });
});

business.put("/", async (c) => {
  const input = await readBody(c, businessSchema);
  const { businessId } = c.var.owner;
  const db = c.env.DB;
  try {
    await db.batch([
      db
        .prepare("UPDATE businesses SET name = ?, slug = ?, timezone = ? WHERE id = ?")
        .bind(input.name, input.slug, input.timezone, businessId),
      db.prepare("DELETE FROM opening_hours WHERE business_id = ?").bind(businessId),
      ...input.hours.map((day) =>
        db
          .prepare(
            "INSERT INTO opening_hours (business_id, weekday, open_min, close_min) VALUES (?, ?, ?, ?)",
          )
          .bind(businessId, day.weekday, day.openMin, day.closeMin),
      ),
    ]);
  } catch (error) {
    if (String(error).includes("UNIQUE constraint failed: businesses.slug")) {
      throw new HTTPException(409, { message: "That link is already taken" });
    }
    throw error;
  }
  return c.json(input);
});
