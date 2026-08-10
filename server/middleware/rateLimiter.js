/**
 * In-memory sliding-window rate limiter for Express.
 * Suitable for single-instance deployments. For multi-instance production,
 * replace the store with Redis or a shared cache.
 */

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const WINDOW_MS = parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000);
const MAX_REQUESTS = parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10);

/** @type {Map<string, number[]>} */
const requestLog = new Map();

/** Periodically purge stale entries to prevent memory leaks */
const CLEANUP_INTERVAL_MS = 5 * 60_000;
setInterval(() => {
  const cutoff = Date.now() - WINDOW_MS;
  for (const [key, timestamps] of requestLog.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      requestLog.delete(key);
    } else {
      requestLog.set(key, active);
    }
  }
}, CLEANUP_INTERVAL_MS).unref?.();

/**
 * Resolves a client identifier from IP or forwarded headers.
 * @param {import('express').Request} req
 * @returns {string}
 */
const getClientKey = (req) => {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
};

/**
 * Creates a rate-limiting middleware with optional overrides.
 * @param {{ windowMs?: number, maxRequests?: number, keyGenerator?: (req: import('express').Request) => string }} [options]
 * @returns {import('express').RequestHandler}
 */
export const createRateLimiter = (options = {}) => {
  const windowMs = options.windowMs ?? WINDOW_MS;
  const maxRequests = options.maxRequests ?? MAX_REQUESTS;
  const keyGenerator = options.keyGenerator ?? getClientKey;

  return (req, res, next) => {
    const key = keyGenerator(req);
    const now = Date.now();
    const cutoff = now - windowMs;

    const timestamps = (requestLog.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSeconds = Math.ceil((oldest + windowMs - now) / 1000);

      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('X-RateLimit-Limit', String(maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.setHeader('X-RateLimit-Reset', String(Math.ceil((oldest + windowMs) / 1000)));

      return res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Too many requests. Try again in ${retryAfterSeconds} second(s).`,
          retryAfterSeconds,
        },
      });
    }

    timestamps.push(now);
    requestLog.set(key, timestamps);

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(maxRequests - timestamps.length));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil((now + windowMs) / 1000)));

    return next();
  };
};

/** Default rate limiter — stricter on AI endpoints */
export const aiRateLimiter = createRateLimiter({
  windowMs: WINDOW_MS,
  maxRequests: MAX_REQUESTS,
});

export default aiRateLimiter;
