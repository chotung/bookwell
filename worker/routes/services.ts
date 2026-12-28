import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { listServices } from "../lib/catalog";
import { readBody, serviceSchema } from "../lib/validate";
import { requireOwner } from "../middleware";
import type { AppEnv } from "../types";

const MAX_SERVICES = 50;

export const services = new Hono<AppEnv>();
services.use(requireOwner);

services.get("/", async (c) => c.json(await listServices(c.env.DB, c.var.owner.businessId)));

services.post("/", async (c) => {
  const input = await readBody(c, serviceSchema);
  const { businessId } = c.var.owner;
  const id = crypto.randomUUID();
  const { meta } = await c.env.DB.prepare(
    `INSERT INTO services (id, business_id, name, duration_min, price_cents, created_at)
     SELECT ?, ?, ?, ?, ?, ?
     WHERE (SELECT count(*) FROM services WHERE business_id = ? AND archived = 0) < ?`,
  )
    .bind(
      id,
      businessId,
      input.name,
      input.durationMin,
      input.priceCents,
      Date.now(),
      businessId,
      MAX_SERVICES,
    )
    .run();
  if (!meta.changes) {
    throw new HTTPException(409, { message: `You can have up to ${MAX_SERVICES} services` });
  }
  return c.json({ id, ...input }, 201);
});

services.put("/:id", async (c) => {
  const input = await readBody(c, serviceSchema);
  const id = c.req.param("id");
  const { meta } = await c.env.DB.prepare(
    `UPDATE services SET name = ?, duration_min = ?, price_cents = ?
     WHERE id = ? AND business_id = ? AND archived = 0`,
  )
    .bind(input.name, input.durationMin, input.priceCents, id, c.var.owner.businessId)
    .run();
  if (!meta.changes) throw new HTTPException(404, { message: "Service not found" });
  return c.json({ id, ...input });
});

services.delete("/:id", async (c) => {
  const { meta } = await c.env.DB.prepare(
    "UPDATE services SET archived = 1 WHERE id = ? AND business_id = ? AND archived = 0",
  )
    .bind(c.req.param("id"), c.var.owner.businessId)
    .run();
  if (!meta.changes) throw new HTTPException(404, { message: "Service not found" });
  return c.body(null, 204);
});
