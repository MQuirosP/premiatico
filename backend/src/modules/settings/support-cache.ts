import { deleteRedisCacheKeys } from '../../core/redis.js';

export const SUPPORT_CACHE_KEY = 'support:info';
export const SUPPORT_CACHE_TTL_SECONDS = 60;

export async function clearPublicSupportCache(): Promise<void> {
  await deleteRedisCacheKeys([SUPPORT_CACHE_KEY]);
}
