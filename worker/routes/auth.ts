import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import {
  createSession,
  deleteSession,
  findOrCreateUser,
  type Profile,
  SESSION_DAYS,
} from "../lib/accounts";
import { randomToken } from "../lib/crypto";
import { authorizeUrl, exchangeCode } from "../lib/google";
import { SESSION_COOKIE } from "../middleware";
import type { AppEnv } from "../types";

const OAUTH_COOKIE = "oauth";
const OAUTH_PATH = "/api/auth";

const isHttps = (c: Context) => new URL(c.req.url).protocol === "https:";
const callbackUrl = (c: Context) => new URL("/api/auth/google/callback", c.req.url).toString();

async function signIn(c: Context<AppEnv>, profile: Profile) {
  const userId = await findOrCreateUser(c.env.DB, profile);
  setCookie(c, SESSION_COOKIE, await createSession(c.env.DB, userId), {
    httpOnly: true,
    secure: isHttps(c),
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return c.redirect("/dashboard");
}

export const auth = new Hono<AppEnv>();

auth.get("/google", async (c) => {
  const state = randomToken();
  const verifier = randomToken();
  setCookie(c, OAUTH_COOKIE, `${state}.${verifier}`, {
    httpOnly: true,
    secure: isHttps(c),
    sameSite: "Lax",
    path: OAUTH_PATH,
    maxAge: 600,
  });
  return c.redirect(
    await authorizeUrl({
      clientId: c.env.GOOGLE_CLIENT_ID,
      redirectUri: callbackUrl(c),
      state,
      verifier,
    }),
  );
});

auth.get("/google/callback", async (c) => {
  const [state, verifier] = (getCookie(c, OAUTH_COOKIE) ?? "").split(".");
  deleteCookie(c, OAUTH_COOKIE, { path: OAUTH_PATH });
  const code = c.req.query("code");
  if (!code || !state || !verifier || c.req.query("state") !== state) {
    return c.redirect("/?error=signin");
  }
  try {
    const profile = await exchangeCode({
      clientId: c.env.GOOGLE_CLIENT_ID,
      clientSecret: c.env.GOOGLE_CLIENT_SECRET,
      redirectUri: callbackUrl(c),
      code,
      verifier,
    });
    return await signIn(c, profile);
  } catch (error) {
    console.error("Google sign-in failed", error);
    return c.redirect("/?error=signin");
  }
});

auth.post("/logout", async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await deleteSession(c.env.DB, token);
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.body(null, 204);
});

// Signs in without Google while developing. Vite replaces import.meta.env.DEV
// with `false` in production builds, which removes this route entirely.
if (import.meta.env.DEV) {
  auth.get("/dev", (c) =>
    signIn(c, { sub: "dev-user", email: "dev@example.com", name: "Dev Owner" }),
  );
}
