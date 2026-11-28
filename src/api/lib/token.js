// Signed tokens, kept apart from the auth routes so any router can verify a
// session without importing the route module and creating a cycle.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { unauthorized } from "./validate.js";
import { log } from "./log.js";

// The secret has to be unguessable. It used to fall back to a constant that was
// in this file, so anyone reading the repository could sign a token for any
// account and read other people's applications. Order of preference:
//   1. AUTH_SECRET from the environment.
//   2. A random secret generated at boot, which invalidates tokens on redeploy
//      but never ships a known key.
// A warning is logged when the fallback is used, so an operator can see that
// sessions will not survive a restart. The value itself is never written out.
function resolveSecret() {
  const provided = process.env.AUTH_SECRET;
  if (provided && provided.length >= 16) return provided;

  if (provided && provided.length > 0) {
    log.warn("AUTH_SECRET is too short, generating one for this process", { length: provided.length });
  } else {
    log.warn("AUTH_SECRET is not set, generating one for this process");
  }
  return randomBytes(32).toString("hex");
}

const SECRET = resolveSecret();
const TTL_SECONDS = Number(process.env.AUTH_TTL_SECONDS || 43_200);

export function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verify(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  const [body, mac] = token.split(".");
  const expected = createHmac("sha256", SECRET).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    // A token with no expiry would be valid forever, which turns one leaked
    // header into a permanent key. makeToken always sets exp, so a missing one
    // means the token was hand-built and should be refused.
    if (typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function makeToken({ role, id, email, name }) {
  return sign({ role, id, email, name, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS });
}

export function readAuth(req) {
  const header = req.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  return verify(header.slice(7));
}

// A guard for one account type. Ends the request with 401 rather than letting a
// route decide, so a missing guard is a visible 401 and not a silent hole.
export function requireAuth(role) {
  return function guard(req, _res, next) {
    const session = readAuth(req);
    if (!session) return next(unauthorized("sign in to continue"));
    if (role && session.role !== role) return next(unauthorized("wrong account type"));
    req.auth = session;
    next();
  };
}
