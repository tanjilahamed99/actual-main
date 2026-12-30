// Small in-memory limiter. Counts reset when the server restarts, and each
// server instance counts separately (use Redis if you run more than one).
exports.rateLimit = ({ max, windowMs, key = (req) => req.ip }) => {
  const buckets = new Map();
  return (req, res, next) => {
    const id = key(req);
    const now = Date.now();
    if (buckets.size > 10000) {
      for (const [k, b] of buckets) if (now > b.resetAt) buckets.delete(k);
    }
    let bucket = buckets.get(id);
    if (!bucket || now > bucket.resetAt) bucket = { count: 0, resetAt: now + windowMs };
    bucket.count += 1;
    buckets.set(id, bucket);
    if (bucket.count > max) {
      res.set("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please wait a few minutes and try again.",
      });
    }
    next();
  };
};
