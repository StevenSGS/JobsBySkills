// A small fixed-window rate limiter.
//
// The deployed demo has a single free instance and a database with a storage
// cap, so one script could exhaust both for everyone else. A dependency-free
// limiter keeps the container small and the behaviour obvious.
//
// Window state lives in memory. That is correct here: Render runs one instance,
// and losing the counters on restart costs nothing.

const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const MAX = Number(process.env.RATE_LIMIT_MAX || 300);
const buckets = new Map();

function sweep(now) {
  for (const [key, bucket] of buckets) {
    if (bucket.reset <= now) buckets.delete(key);
  }
}

export function rateLimit({ windowMs = WINDOW_MS, max = MAX } = {}) {
  return function limiter(req, res, next) {
    const now = Date.now();
    const key = req.ip || "unknown";

    if (buckets.size > 10_000) sweep(now);

    let bucket = buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      bucket = { count: 0, reset: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, max - bucket.count);
    res.set("RateLimit-Limit", String(max));
    res.set("RateLimit-Remaining", String(remaining));
    res.set("RateLimit-Reset", String(Math.ceil((bucket.reset - now) / 1000)));

    if (bucket.count > max) {
      res.set("Retry-After", String(Math.ceil((bucket.reset - now) / 1000)));
      return res.status(429).json({ error: "rate_limited" });
    }
    next();
  };
}
