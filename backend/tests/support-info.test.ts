import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findUniqueMock, redisStore } = vi.hoisted(() => ({
  findUniqueMock: vi.fn(),
  redisStore: new Map<string, string>(),
}));

vi.mock('../src/core/prisma.js', () => ({
  prisma: {
    paymentSettings: {
      findUnique: findUniqueMock,
    },
  },
}));

vi.mock('../src/core/redis.js', () => ({
  REDIS_PREFIXES: {
    CACHE: 'premiatico:cache:',
    RATE: 'premiatico:rate:',
    JOBS: 'premiatico:jobs:',
  },
  getOrSetRedisJson: vi.fn(
    async ({ key, loader }: { key: string; ttlSeconds: number; loader: () => Promise<unknown> }) => {
      const existing = redisStore.get(key);
      if (existing !== undefined) {
        return JSON.parse(existing);
      }
      const value = await loader();
      redisStore.set(key, JSON.stringify(value));
      return value;
    },
  ),
  deleteRedisCacheKeys: vi.fn(async (keys: string[]) => {
    for (const k of keys) redisStore.delete(k);
  }),
}));

const {
  clearPublicSupportCache,
  DEFAULT_PAYMENT_SETTINGS,
  getPublicSupportInfo,
} = await import('../src/modules/settings/payment-settings.module.js');

describe('getPublicSupportInfo', () => {
  beforeEach(async () => {
    redisStore.clear();
    await clearPublicSupportCache();
    findUniqueMock.mockReset();
  });

  it('returns default payment settings and supportWhatsapp when no row exists', async () => {
    findUniqueMock.mockResolvedValue(null);

    const info = await getPublicSupportInfo();

    expect(info).toEqual({
      ...DEFAULT_PAYMENT_SETTINGS,
      supportWhatsapp: DEFAULT_PAYMENT_SETTINGS.sinpePhone,
    });
  });

  it('returns configured SINPE details without exposing internal metadata and caches in Redis', async () => {
    findUniqueMock.mockResolvedValue({
      id: 'default',
      sinpePhone: '72666369',
      sinpeHolderName: 'Premiático CR',
      sinpeBankName: 'BAC Credomatic',
      sinpeInstructions: 'Transferir monto exacto.',
      sinpeDetailNotice: 'Incluir referencia.',
      facebookUrl: 'https://facebook.com/premiatico',
      instagramUrl: 'https://instagram.com/premiatico',
      updatedById: 'admin-123',
      updatedAt: new Date('2026-12-07T00:00:00Z'),
    });

    const first = await getPublicSupportInfo();
    const second = await getPublicSupportInfo();

    expect(findUniqueMock).toHaveBeenCalledTimes(1);
    expect(first).toEqual({
      sinpePhone: '72666369',
      sinpeHolderName: 'Premiático CR',
      sinpeBankName: 'BAC Credomatic',
      sinpeInstructions: 'Transferir monto exacto.',
      sinpeDetailNotice: 'Incluir referencia.',
      facebookUrl: 'https://facebook.com/premiatico',
      instagramUrl: 'https://instagram.com/premiatico',
      supportWhatsapp: '72666369',
    });
    expect(second).toEqual(first);
    expect(first).not.toHaveProperty('updatedById');
    expect(first).not.toHaveProperty('updatedAt');
  });
});
