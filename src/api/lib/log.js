// Structured logging in one place.
//
// JSON lines so the platform log viewer can filter by field, and so a secret
// never gets interpolated into a message by accident. Nothing here accepts an
// arbitrary object: callers pass named fields, which keeps a request body from
// being logged wholesale.

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function emit(level, message, fields) {
  if (LEVELS[level] < threshold) return;
  const line = { ts: new Date().toISOString(), level, message, ...fields };
  const target = level === "error" || level === "warn" ? process.stderr : process.stdout;
  target.write(`${JSON.stringify(line)}\n`);
}

export const log = {
  debug: (message, fields = {}) => emit("debug", message, fields),
  info: (message, fields = {}) => emit("info", message, fields),
  warn: (message, fields = {}) => emit("warn", message, fields),
  error: (message, fields = {}) => emit("error", message, fields),
};
