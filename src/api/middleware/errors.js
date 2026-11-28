// Central error handling, so no route has to build a response for a failure.
import { log } from "../lib/log.js";

export function errorHandler(error, req, res, _next) {
  const status = error.status ?? 500;
  const code = error.code ?? "internal_error";

  if (status >= 500) {
    log.error("request failed", { path: req.path, message: error.message });
  }

  // Never echo a stack or a driver message to the client: those can contain the
  // connection string or a fragment of SQL.
  res.status(status).json({
    error: code,
    message: status >= 500 ? "something went wrong" : error.message,
  });
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: "not_found", message: "no such endpoint" });
}
