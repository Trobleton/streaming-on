import type { MiddlewareHandler } from "hono";

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

function pruneExpiredBuckets(now: number, maxBuckets: number) {
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) {
      buckets.delete(key);
    }
  }

  // Hard cap: evict oldest entries if still over limit
  while (buckets.size >= maxBuckets) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

export function rateLimit(options?: {
  windowMs?: number;
  maxRequests?: number;
  maxBuckets?: number;
}): MiddlewareHandler {
  const windowMs = options?.windowMs ?? 60_000;
  const maxRequests = options?.maxRequests ?? 120;
  const maxBuckets = options?.maxBuckets ?? 5000;

  return async (c, next) => {
    const forwarded = c.req.header("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || "local";
    const now = Date.now();

    if (buckets.size >= maxBuckets || (buckets.size > 500 && buckets.size % 100 === 0)) {
      pruneExpiredBuckets(now, maxBuckets);
    }

    let bucket = buckets.get(ip);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, maxRequests - bucket.count);
    c.header("X-RateLimit-Limit", String(maxRequests));
    c.header("X-RateLimit-Remaining", String(remaining));
    c.header("X-RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > maxRequests) {
      return c.json(
        {
          error: "Too many requests. Please wait a moment and try again.",
        },
        429
      );
    }

    await next();
  };
}
