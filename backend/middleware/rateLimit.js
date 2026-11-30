// Lightweight in-memory rate limiter (per IP + route key)
const buckets = new Map();

function rateLimit({ windowMs = 60_000, max = 30, key = 'default' } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const id = `${key}:${req.ip}`;
    const entry = buckets.get(id) || { count: 0, resetAt: now + windowMs };

    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }

    entry.count += 1;
    buckets.set(id, entry);

    if (entry.count > max) {
      return res.status(429).json({ error: 'Too many requests, please slow down' });
    }
    next();
  };
}

// Periodically clean stale buckets
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets) {
    if (now > v.resetAt) buckets.delete(k);
  }
}, 60_000).unref();

module.exports = { rateLimit };
