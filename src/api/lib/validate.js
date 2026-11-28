// Request validation, small and explicit.
//
// A schema library would be another dependency for four shapes, and the error
// messages here are the ones the frontend already displays.

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message ?? code);
    this.status = status;
    this.code = code;
  }
}

export const bad = (code, message) => new HttpError(400, code, message);
export const unauthorized = (message) => new HttpError(401, "unauthorized", message);
export const forbidden = (message) => new HttpError(403, "forbidden", message);
export const notFound = (message) => new HttpError(404, "not_found", message);
export const conflict = (code, message) => new HttpError(409, code, message);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function requireString(value, field, { min = 1, max = 5000 } = {}) {
  if (typeof value !== "string") throw bad("invalid_field", `${field} must be text`);
  const trimmed = value.trim();
  if (trimmed.length < min) throw bad("invalid_field", `${field} is too short`);
  if (trimmed.length > max) throw bad("invalid_field", `${field} is too long`);
  return trimmed;
}

export function optionalString(value, field, options = {}) {
  if (value === undefined || value === null || value === "") return null;
  return requireString(value, field, options);
}

export function requireEmail(value) {
  const email = requireString(value, "email", { max: 200 }).toLowerCase();
  if (!EMAIL.test(email)) throw bad("invalid_email", "email is not valid");
  return email;
}

export function requirePassword(value) {
  const password = requireString(value, "password", { min: 8, max: 200 });
  return password;
}

export function optionalInt(value, field, { min = -Infinity, max = Infinity } = {}) {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  if (!Number.isInteger(number)) throw bad("invalid_field", `${field} must be an integer`);
  if (number < min || number > max) throw bad("invalid_field", `${field} is out of range`);
  return number;
}

export function requireId(value, field = "id") {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw bad("invalid_id", `${field} must be a positive integer`);
  }
  return number;
}

// Wraps an async handler so a rejected promise reaches the error middleware
// instead of becoming an unhandled rejection.
export const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export function oneOf(value, allowed, field) {
  if (!allowed.includes(value)) {
    throw bad("invalid_field", `${field} must be one of: ${allowed.join(", ")}`);
  }
  return value;
}
