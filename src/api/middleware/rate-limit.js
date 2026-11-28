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
// Behind one reverse proxy the socket address is the proxy, so every visitor
// would share a bucket and one script would starve the rest. Counting by the
// forwarded address is only safe when the proxy is ours and it overwrites the
// header; otherwise a client could pick a new identity per request, which is
// exactly what used to happen here.
const TRUST_FORWARDED = process.env.TRUST_FORWARDED_FOR === "true";
const buckets = new Map();

// Right-most entry: the proxy appends the address it saw, while anything to the
// left may have been supplied by the client itself.
function clientKey(req) {
  if (TRUST_FORWARDED) {
    const forwarded = req.get("x-forwarded-for");
    if (forwarded) {
      const hops = forwarded.split(",").map((hop) => hop.trim()).filter(Boolean);
      if (hops.length) return hops[hops.length - 1];
    }
  }
  return req.socket?.remoteAddress || "unknown";
}

function sweep(now) {
  for (const [key, bucket] of buckets) {
    if (bucket.reset <= now) buckets.delete(key);
  }
}

export function rateLimit({ windowMs = WINDOW_MS, max = MAX } = {}) {
  return function limiter(req, res, next) {
    const now = Date.now();
    const key = clientKey(req);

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
