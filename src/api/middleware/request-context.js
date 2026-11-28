// Per-visitor isolation.
//
// The public demo is shared by everyone who opens the link, so two strangers
// must never see each other's applications. Each visitor gets an opaque session
// id; rows they create carry it, reads are scoped to it, and seed data (which
// has no session) stays visible to all.
//
// The id travels in a header rather than a cookie on purpose: the frontend is
// served from a different origin than the API, and a SameSite cookie across
// sites is a source of bugs that this demo does not need.

import { randomUUID } from "node:crypto";
import { log } from "../lib/log.js";

const HEADER = "x-demo-session";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function requestContext(req, res, next) {
  const supplied = req.get(HEADER);
  const sessionId = supplied && UUID.test(supplied) ? supplied : randomUUID();

  req.sessionId = sessionId;
  res.set(HEADER, sessionId);
  res.set("Vary", HEADER);

  const started = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    // The path is logged, never the query string or the body: a demo should not
    // build a log full of whatever a visitor typed.
    log.info("request", {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      ms: Math.round(ms),
    });
  });

  next();
}

export function requireSession(req, _res, next) {
  if (!req.sessionId) {
    const error = new Error("session required");
    error.status = 400;
    return next(error);
  }
  next();
}
