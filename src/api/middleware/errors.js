// Central error handling, so no route has to build a response for a failure.
import { log } from "../lib/log.js";

// Postgres constraint and encoding violations are a client problem: a value the
// caller sent does not fit the schema. Translating them here keeps every route
// from repeating the same try/catch, and keeps a driver message off the wire.
const PG_ERRORS = {
  23505: [409, "conflict", "a record with those values already exists"],
  23503: [400, "invalid_reference", "a referenced record does not exist"],
  23514: [400, "invalid_field", "a value is outside the allowed range"],
  22001: [400, "invalid_field", "a value is too long"],
  22003: [400, "invalid_field", "a number is outside the allowed range"],
  22021: [400, "invalid_field", "a value contains characters that cannot be stored"],
  "22P02": [400, "invalid_field", "a value has the wrong format"],
};

function fromDatabase(error) {
  const mapped = PG_ERRORS[error.code];
  if (!mapped) return null;
  const [status, code, message] = mapped;
  return { status, code, message };
}

export function errorHandler(error, req, res, _next) {
  const database = fromDatabase(error);
  const status = database?.status ?? error.status ?? 500;
  const code = database?.code ?? error.code ?? "internal_error";

  if (status >= 500) {
    log.error("request failed", { path: req.path, message: error.message });
  }

  // Never echo a stack or a driver message to the client: those can contain the
  // connection string or a fragment of SQL.
  let message = database?.message ?? error.message;
  if (status >= 500) message = "something went wrong";

  // Body parser failures arrive as SyntaxError with a status and the V8 wording
  // in the message. That wording is noise for the visitor, and the parser also
  // rejects JSON that is valid but not an object or array.
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "invalid_json", message: "the request body must be a valid JSON object" });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: "payload_too_large", message: "the request body is too large" });
  }

  res.status(status).json({ error: code, message });
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: "not_found", message: "no such endpoint" });
}
