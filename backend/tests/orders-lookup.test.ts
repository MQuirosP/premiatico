import { beforeEach, describe, expect, it, vi } from 'vitest';

const findManyMock = vi.fn();

vi.mock('../src/core/prisma.js', () => ({
  prisma: {
    order: {
      findMany: findManyMock,
    },
  },
}));

vi.mock('../src/core/storage.js', () => ({
  getSignedDownloadUrl: vi.fn().mockResolvedValue(null),
}));

const { lookupPublicOrdersByCustomer } = await import(
  '../src/modules/orders/orders.service.js'
);

describe('lookupPublicOrdersByCustomer', () => {
  beforeEach(() => {
    findManyMock.mockReset();
    findManyMock.mockResolvedValue([]);
  });

  it('queries active, closed, and completed campaigns while excluding expired/cancelled attempts', async () => {
    await lookupPublicOrdersByCustomer('88887777');

    expect(findManyMock).toHaveBeenCalledTimes(1);
    const callArg = findManyMock.mock.calls[0]?.[0] as {
      where: {
        customer: { phone?: string; email?: string };
        OR: Array<Record<string, unknown>>;
      };
    };

    expect(callArg.where.customer).toEqual({ phone: '88887777' });
    expect(callArg.where.OR).toEqual([
      {
        campaign: { status: 'ACTIVE' },
        status: { in: ['CONFIRMED', 'UNDER_REVIEW', 'PENDING_PAYMENT'] },
      },
      {
        campaign: { status: { in: ['CLOSED', 'COMPLETED'] } },
        status: { in: ['CONFIRMED', 'UNDER_REVIEW'] },
      },
    ]);
  });

  it('normalizes email lookups to lowercase', async () => {
    await lookupPublicOrdersByCustomer('Cliente@Ejemplo.COM');

    const callArg = findManyMock.mock.calls[0]?.[0] as {
      where: { customer: { email?: string } };
    };
    expect(callArg.where.customer).toEqual({ email: 'cliente@ejemplo.com' });
  });
});
