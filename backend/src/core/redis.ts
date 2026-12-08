import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export const REDIS_PREFIXES = {
  CACHE: 'premiatico:cache:',
  RATE: 'premiatico:rate:',
  JOBS: 'premiatico:jobs:',
} as const;

export type RedisPrefix = (typeof REDIS_PREFIXES)[keyof typeof REDIS_PREFIXES];

export function buildRedisKey(prefix: RedisPrefix, key: string): string {
  return `${prefix}${key}`;
}

let redisClient: Redis | null = null;
let lastRedisErrorLogAt = 0;

export function getRedisClient(): Redis | null {
  if (!env.REDIS_URL) {
    return null;
  }
  if (!redisClient) {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 3_000,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: (times) => Math.min(times * 1_000, 30_000),
    });
    redisClient.on('error', (err) => {
      const now = Date.now();
      if (now - lastRedisErrorLogAt >= 30_000) {
        lastRedisErrorLogAt = now;
        logger.error({ err: err.message }, 'Redis connection error');
      }
    });
  }
  return redisClient;
}

const inFlightCacheLoads = new Map<string, Promise<unknown>>();

export async function getOrSetRedisJson<T>(params: {
  key: string;
  ttlSeconds: number;
  loader: () => Promise<T>;
}): Promise<T> {
  const fullKey = buildRedisKey(REDIS_PREFIXES.CACHE, params.key);
  const redis = getRedisClient();

  if (redis) {
    try {
      const cached = await redis.get(fullKey);
      if (cached !== null) {
        return JSON.parse(cached) as T;
      }
    } catch {
      // Fall through to loader when Redis is temporarily unavailable
    }
  }

  const existingLoad = inFlightCacheLoads.get(fullKey) as Promise<T> | undefined;
  if (existingLoad) {
    return existingLoad;
  }

  const loadPromise = (async () => {
    const fresh = await params.loader();
    if (redis && params.ttlSeconds > 0) {
      await redis
        .set(fullKey, JSON.stringify(fresh), 'EX', params.ttlSeconds)
        .catch(() => undefined);
    }
    return fresh;
  })().finally(() => {
    inFlightCacheLoads.delete(fullKey);
  });

  inFlightCacheLoads.set(fullKey, loadPromise);
  return loadPromise;
}

export async function deleteRedisCacheKeys(keys: string[]): Promise<void> {
  const redis = getRedisClient();
  if (!redis || keys.length === 0) return;

  const fullKeys = keys.map((k) => buildRedisKey(REDIS_PREFIXES.CACHE, k));
  await redis.del(...fullKeys).catch(() => undefined);
}

export async function deleteRedisCacheByPrefix(prefix: string): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;

  const matchPattern = `${buildRedisKey(REDIS_PREFIXES.CACHE, prefix)}*`;
  let cursor = '0';

  try {
    do {
      const [nextCursor, foundKeys] = await redis.scan(
        cursor,
        'MATCH',
        matchPattern,
        'COUNT',
        100,
      );
      cursor = nextCursor;
      if (foundKeys.length > 0) {
        await redis.del(...foundKeys).catch(() => undefined);
      }
    } while (cursor !== '0');
  } catch {
    // Ignore scan failures
  }
}
