import { z } from "zod";
import type { Profile } from "./accounts";
import { sha256 } from "./crypto";

const claimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  exp: z.number(),
  sub: z.string().min(1),
  email: z.email(),
  email_verified: z.literal(true),
  name: z.string().optional(),
});

export async function authorizeUrl(options: {
  clientId: string;
  redirectUri: string;
  state: string;
  verifier: string;
}): Promise<string> {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: options.clientId,
    redirect_uri: options.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: options.state,
    code_challenge: await sha256(options.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return url.toString();
}

export async function exchangeCode(options: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
  verifier: string;
}): Promise<Profile> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: options.clientId,
      client_secret: options.clientSecret,
      redirect_uri: options.redirectUri,
      code: options.code,
      code_verifier: options.verifier,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed with ${res.status}`);
  const { id_token } = z.object({ id_token: z.string() }).parse(await res.json());

  // The token came straight from Google over TLS, so OpenID Connect allows
  // skipping the signature check (Core 1.0, section 3.1.3.7). The claims still
  // have to be ours and current.
  const payload = id_token.split(".")[1] ?? "";
  const bytes = Uint8Array.from(atob(payload.replaceAll("-", "+").replaceAll("_", "/")), (char) =>
    char.charCodeAt(0),
  );
  const claims = claimsSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
  if (claims.aud !== options.clientId) throw new Error("ID token is for another client");
  if (claims.exp * 1000 <= Date.now()) throw new Error("ID token has expired");

  return {
    sub: claims.sub,
    email: claims.email,
    name: claims.name?.trim() || claims.email.split("@")[0] || "Owner",
  };
}
