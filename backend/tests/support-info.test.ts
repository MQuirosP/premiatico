import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUniqueMock = vi.fn();

vi.mock('../src/core/prisma.js', () => ({
  prisma: {
    paymentSettings: {
      findUnique: findUniqueMock,
    },
  },
}));

const {
  clearPublicSupportCache,
  DEFAULT_PAYMENT_SETTINGS,
  getPublicSupportInfo,
} = await import('../src/modules/settings/payment-settings.module.js');

describe('getPublicSupportInfo', () => {
  beforeEach(() => {
    clearPublicSupportCache();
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

  it('returns configured SINPE details without exposing internal metadata and caches result', async () => {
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
