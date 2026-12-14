function createLoginRateLimiter({
  limit = 5,
  windowMs = 15 * 60 * 1000,
  maxTrackedIps = 10000,
  now = Date.now
} = {}) {
  if (!Number.isInteger(limit) || limit < 1 || windowMs < 1 || maxTrackedIps < 1) {
    throw new Error("Login rate limiter configuration is invalid");
  }

  const attempts = new Map();

  return function loginRateLimiter(req, res, next) {
    const timestamp = now();
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    let entry = attempts.get(ip);

    if (!entry || entry.resetAt <= timestamp) {
      if (entry) {
        attempts.delete(ip);
      }

      if (attempts.size >= maxTrackedIps) {
        for (const [trackedIp, trackedEntry] of attempts) {
          if (trackedEntry.resetAt <= timestamp) {
            attempts.delete(trackedIp);
          }
        }
      }

      if (attempts.size >= maxTrackedIps) {
        return sendRateLimitResponse(res, windowMs);
      }

      entry = { count: 0, resetAt: timestamp + windowMs };
      attempts.set(ip, entry);
    }

    if (entry.count >= limit) {
      return sendRateLimitResponse(res, entry.resetAt - timestamp);
    }

    entry.count += 1;
    return next();
  };
}

function sendRateLimitResponse(res, remainingMs) {
  res.set("Retry-After", String(Math.max(1, Math.ceil(remainingMs / 1000))));
  return res.status(429).json({
    message: "Too many login attempts. Try again later."
  });
}

module.exports = { createLoginRateLimiter };
