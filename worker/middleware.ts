import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import { findOwner } from "./lib/accounts";
import type { AppEnv } from "./types";

export const SESSION_COOKIE = "session";

/** Blocks cross-site writes. Browsers send Origin on every non-GET request. */
export const sameOrigin = createMiddleware<AppEnv>(async (c, next) => {
  const isRead = c.req.method === "GET" || c.req.method === "HEAD";
  if (!isRead && c.req.header("Origin") !== new URL(c.req.url).origin) {
    throw new HTTPException(403, { message: "Cross-site request blocked" });
  }
  await next();
});

/** Loads the signed-in owner. Every owner query must filter by owner.businessId. */
export const requireOwner = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, SESSION_COOKIE);
  const owner = token ? await findOwner(c.env.DB, token) : null;
  if (!owner) throw new HTTPException(401, { message: "Please sign in" });
  c.set("owner", owner);
  await next();
});

/**
 * Limits each visitor by IP address. Cloudflare sets CF-Connecting-IP itself, so
 * visitors can't fake it. Counts are per Cloudflare location and approximate.
 */
export const rateLimit = createMiddleware<AppEnv>(async (c, next) => {
  const { pathname } = new URL(c.req.url);
  const isPublicWrite = c.req.method !== "GET" && pathname.startsWith("/api/public/");
  const isSignIn = pathname.startsWith("/api/auth/");
  const limiter = isPublicWrite || isSignIn ? c.env.WRITE_LIMIT : c.env.API_LIMIT;
  const { success } = await limiter.limit({ key: c.req.header("CF-Connecting-IP") ?? "unknown" });
  if (!success) {
    throw new HTTPException(429, { message: "Too many requests. Please try again in a minute." });
  }
  await next();
});

/** API responses hold personal data, so nothing should store them. */
export const privateResponses = createMiddleware<AppEnv>(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
  c.header("X-Content-Type-Options", "nosniff");
});
