// Signed tokens, kept apart from the auth routes so any router can verify a
// session without importing the route module and creating a cycle.

import { createHmac, timingSafeEqual } from "node:crypto";
import { unauthorized } from "./validate.js";

const SECRET = process.env.AUTH_SECRET || "demo-only-secret-change-me";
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
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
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
