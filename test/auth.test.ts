import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vitest";
import { api, signInAs } from "./helpers";

const cookieValue = (res: Response, name: string) =>
  res.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split(";")[0];

function mockGoogle(claims: Record<string, unknown> = {}) {
  const payload = btoa(
    JSON.stringify({
      iss: "https://accounts.google.com",
      aud: "test-client",
      exp: Math.floor(Date.now() / 1000) + 3600,
      sub: "google-1",
      email: "ada@example.com",
      email_verified: true,
      name: "Ada",
      ...claims,
    }),
  );
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => Response.json({ id_token: `header.${payload}.signature` }));
}

async function startSignIn() {
  const res = await api("/auth/google");
  const url = new URL(res.headers.get("Location") ?? "");
  return { url, cookie: cookieValue(res, "oauth"), state: url.searchParams.get("state") };
}

describe("Google sign-in", () => {
  it("creates an account and business, then recognizes the same user", async () => {
    const google = mockGoogle();
    for (let i = 0; i < 2; i++) {
      const { url, cookie, state } = await startSignIn();
      expect(url.hostname).toBe("accounts.google.com");
      expect(url.searchParams.get("redirect_uri")).toBe(
        "https://example.com/api/auth/google/callback",
      );
      const res = await api(`/auth/google/callback?code=abc&state=${state}`, { cookie });
      expect(res.headers.get("Location")).toBe("/dashboard");

      const me = await api("/me", { cookie: cookieValue(res, "session") });
      expect(await me.json()).toMatchObject({
        email: "ada@example.com",
        business: { name: "Ada's business" },
      });
    }
    expect(google).toHaveBeenCalledTimes(2);
    expect(await env.DB.prepare("SELECT count(*) AS n FROM businesses").first("n")).toBe(1);
  });

  it("rejects a callback whose state doesn't match", async () => {
    const google = mockGoogle();
    const { cookie } = await startSignIn();
    const res = await api("/auth/google/callback?code=abc&state=forged", { cookie });
    expect(res.headers.get("Location")).toBe("/?error=signin");
    expect(google).not.toHaveBeenCalled();
  });

  it.each([
    ["another client", { aud: "someone-else" }],
    ["an expired token", { exp: 1 }],
    ["an unverified email", { email_verified: false }],
  ])("rejects an ID token for %s", async (_case, claims) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockGoogle(claims);
    const { cookie, state } = await startSignIn();
    const res = await api(`/auth/google/callback?code=abc&state=${state}`, { cookie });
    expect(res.headers.get("Location")).toBe("/?error=signin");
    expect(cookieValue(res, "session")).toBeUndefined();
  });
});

describe("sessions", () => {
  it("rejects missing, invalid and expired sessions", async () => {
    expect((await api("/me")).status).toBe(401);
    expect((await api("/me", { cookie: "session=nope" })).status).toBe(401);
    const cookie = await signInAs("Ada");
    await env.DB.prepare("UPDATE sessions SET expires_at = 1").run();
    expect((await api("/me", { cookie })).status).toBe(401);
  });

  it("ends the session on sign-out", async () => {
    const cookie = await signInAs("Ada");
    expect((await api("/me", { cookie })).status).toBe(200);
    expect((await api("/auth/logout", { method: "POST", cookie })).status).toBe(204);
    expect((await api("/me", { cookie })).status).toBe(401);
  });

  it("blocks cross-site writes", async () => {
    const cookie = await signInAs("Ada");
    const headers = { Origin: "https://evil.example" };
    const res = await api("/auth/logout", { method: "POST", cookie, headers });
    expect(res.status).toBe(403);
    expect((await api("/me", { cookie })).status).toBe(200);
  });
});
