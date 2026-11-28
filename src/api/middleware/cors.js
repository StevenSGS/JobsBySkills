// Cross-origin access for the deployed frontend.
//
// Locally the frontend and the API share an origin (Vite proxies /api), so this
// middleware does nothing. In production they are separate hosts — the static
// site on a pages domain, the API on a render domain — and without this every
// request is blocked by the browser before it reaches a route.
//
// The allowlist is explicit and read from the environment: a wildcard here would
// let any page on the internet call the API with a visitor's credentials.

import { log } from "../lib/log.js";

const DEFAULT_ORIGINS = ["http://localhost:5199", "http://127.0.0.1:5199"];

function allowedOrigins() {
  const configured = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_ORIGINS;
}

export function cors() {
  const allowed = allowedOrigins();
  if (process.env.CORS_ORIGINS) {
    log.info("cors enabled", { origins: allowed.length });
  }

  return function corsMiddleware(req, res, next) {
    const origin = (req.get("origin") || "").replace(/\/+$/, "");

    if (origin && allowed.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      // The session id comes back in a header, so the browser has to be told it
      // is readable; without this the client cannot keep its own session.
      res.set("Access-Control-Expose-Headers", "x-demo-session, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, Retry-After");
      res.set("Vary", "Origin");
    }

    if (req.method === "OPTIONS") {
      if (origin && allowed.includes(origin)) {
        res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
        res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-demo-session, x-ai-key, x-ai-provider, x-ai-model, x-ai-base");
        // Ten minutes is enough to avoid a preflight per request and short
        // enough that changing the allowlist takes effect the same session.
        res.set("Access-Control-Max-Age", "600");
      }
      return res.status(204).end();
    }

    next();
  };
}
