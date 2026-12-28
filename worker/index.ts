import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { deleteExpiredSessions } from "./lib/accounts";
import { privateResponses, rateLimit, requireOwner, sameOrigin } from "./middleware";
import { auth } from "./routes/auth";
import { bookings } from "./routes/bookings";
import { business } from "./routes/business";
import { publicRoutes } from "./routes/public";
import { services } from "./routes/services";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>().basePath("/api");

app.use(privateResponses, rateLimit, sameOrigin);

app.get("/health", (c) => c.json({ ok: true }));
app.route("/auth", auth);
app.route("/bookings", bookings);
app.route("/business", business);
app.route("/services", services);
app.route("/public", publicRoutes);
app.get("/me", requireOwner, (c) => {
  const { email, name, slug, businessName, timezone } = c.var.owner;
  return c.json({ email, name, business: { slug, name: businessName, timezone } });
});

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_controller, env) {
    await deleteExpiredSessions(env.DB);
  },
} satisfies ExportedHandler<Env>;
