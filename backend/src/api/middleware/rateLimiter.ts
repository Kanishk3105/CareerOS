import { NextFunction, Request, Response } from "express";
import { TooManyRequestsError } from "../../common/errors";

interface Bucket {
  count: number;
  windowStart: number;
}

/**
 * In-memory fixed-window limiter for high-value auth endpoints
 * (ARCH-007 §17, §91). A single process is sufficient for this stage;
 * a multi-instance deployment would move this to a shared store
 * (e.g. the cache layer from ARCH-015) without changing the interface.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
  clock?: () => number;
}) {
  const buckets = new Map<string, Bucket>();
  const clock = options.clock ?? Date.now;

  return function rateLimiter(req: Request, _res: Response, next: NextFunction): void {
    const key = `${options.keyPrefix}:${req.ip}`;
    const now = clock();
    const bucket = buckets.get(key);

    if (!bucket || now - bucket.windowStart >= options.windowMs) {
      buckets.set(key, { count: 1, windowStart: now });
      next();
      return;
    }

    if (bucket.count >= options.max) {
      throw new TooManyRequestsError("Too many requests, please try again later");
    }

    bucket.count += 1;
    next();
  };
}
