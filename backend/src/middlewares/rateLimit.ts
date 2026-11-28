import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../core/errors.js';
import { buildRedisKey, getRedisClient, REDIS_PREFIXES } from '../core/redis.js';

const memoryRateBuckets = new Map<string, { count: number; resetAt: number }>();

function incrementMemoryBucket(key: string, windowSeconds: number): number {
  const now = Date.now();
  if (memoryRateBuckets.size > 5000) {
    for (const [k, v] of memoryRateBuckets.entries()) {
      if (v.resetAt <= now) memoryRateBuckets.delete(k);
    }
  }
  const existing = memoryRateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryRateBuckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

export function rateLimit(options: {
  keyPrefix: string;
  windowSeconds: number;
  maxRequests: number;
}) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const ip = req.ip || 'unknown';
    const memoryKey = `${options.keyPrefix}:${ip}`;
    const redis = getRedisClient();

    if (!redis) {
      const count = incrementMemoryBucket(memoryKey, options.windowSeconds);
      if (count > options.maxRequests) {
        next(
          new AppError(
            'Demasiadas solicitudes. Intentá de nuevo en unos momentos.',
            429,
            'RATE_LIMITED',
          ),
        );
        return;
      }
      next();
      return;
    }

    const key = buildRedisKey(REDIS_PREFIXES.RATE, memoryKey);

    try {
      const current = await redis.incr(key);
      if (current === 1) {
        await redis.expire(key, options.windowSeconds);
      }
      if (current > options.maxRequests) {
        next(
          new AppError(
            'Demasiadas solicitudes. Intentá de nuevo en unos momentos.',
            429,
            'RATE_LIMITED',
          ),
        );
        return;
      }
    } catch {
      const count = incrementMemoryBucket(memoryKey, options.windowSeconds);
      if (count > options.maxRequests) {
        next(
          new AppError(
            'Demasiadas solicitudes. Intentá de nuevo en unos momentos.',
            429,
            'RATE_LIMITED',
          ),
        );
        return;
      }
    }

    next();
  };
}
