import { tooMany } from './http.js';

/**
 * In-memory sliding-window rate limiter.
 * Deliberately dependency-free; behind multiple instances, point this at a
 * shared store (Redis) — the interface is intentionally tiny.
 */
const buckets = new Map();

function hit(key, limit, windowMs) {
  const now = Date.now();
  let entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    entry = { count: 0, resetAt: now + windowMs };
    buckets.set(key, entry);
  }
  entry.count += 1;
  const allowed = entry.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - entry.count),
    retryAfter: Math.ceil((entry.resetAt - now) / 1000),
  };
}

export function rateLimit({ limit, windowMs = 60_000, keyFn = (req) => req.ip, message }) {
  return (req, res, next) => {
    const id = `${req.method}:${req.baseUrl}${req.path}:${keyFn(req)}`;
    const result = hit(id, limit, windowMs);
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(result.remaining));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfter));
      return next(tooMany(message || `Too many requests. Please wait ${result.retryAfter}s and try again.`));
    }
    next();
  };
}

/** Periodically drop stale buckets so memory stays bounded. */
export function startRateLimitJanitor() {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k);
  }, 120_000);
  timer.unref?.();
  return () => clearInterval(timer);
}
