import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const superAdminHash = bcrypt.hashSync('SuperSecret123!', 10);
const sellerHash = bcrypt.hashSync('SellerSecret123!', 10);

const mockUsers = [
  {
    id: 'user_super',
    name: 'Super Admin',
    username: 'superadmin',
    email: 'super@premiatico.com',
    passwordHash: superAdminHash,
    role: 'SUPER_ADMIN' as const,
    isActive: true,
    hasCompletedCampaignTour: true,
    defaultCommissionBps: 0,
    cashFundAmount: 0,
  },
  {
    id: 'user_seller',
    name: 'Carlos Vendedor',
    username: 'carlos',
    email: 'carlos@premiatico.com',
    passwordHash: sellerHash,
    role: 'SELLER' as const,
    isActive: true,
    hasCompletedCampaignTour: false,
    defaultCommissionBps: 1000, // 10%
    cashFundAmount: 20000,
  },
];

const mockCampaign = {
  id: 'camp_1',
  slug: 'campana-uno',
  title: 'Campaña Uno',
  status: 'ACTIVE',
  totalFichas: 1000,
  enableInverseNumbers: false,
  paymentWindowMinutes: 60,
  startAt: new Date(Date.now() - 3600_000),
  endAt: new Date(Date.now() + 86400_000),
  drawAt: null,
  combos: [
    {
      id: 'combo_1',
      campaignId: 'camp_1',
      name: '1 Pase',
      description: null,
      price: 5000,
      passQuantity: 1,
      fichaQuantity: 2,
      badgeLabel: null,
      isActive: true,
      sortOrder: 0,
      passItems: [],
    },
  ],
  _count: { participations: 0 },
};

const mockMovements: Array<{
  id: string;
  sellerId: string;
  orderId: string | null;
  type: string;
  amount: number;
  balanceAfter: number;
  notes: string | null;
  createdById: string | null;
  createdAt: Date;
}> = [];

const mockExpenses: Array<{
  id: string;
  campaignId: string;
  category: string;
  description: string;
  amount: number;
  createdById: string | null;
  createdAt: Date;
}> = [];

const mockOrders: Array<{
  id: string;
  publicReference: string;
  campaignId: string;
  channel: string;
  sellerId: string | null;
  status: string;
  totalAmount: number;
  commissionRateBps: number;
  commissionAmount: number;
  netPlatformAmount: number;
}> = [];

vi.mock('../src/core/prisma.js', () => {
  const client: Record<string, unknown> = {
    $queryRaw: vi.fn(async () => []),
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(client)),
    adminUser: {
      findFirst: vi.fn(async ({ where }: { where: { OR: Array<{ email?: string; username?: string }> } }) => {
        const targets = where.OR.flatMap((c) => [c.email, c.username].filter(Boolean));
        return (
          mockUsers.find((u) => targets.includes(u.email) || (u.username && targets.includes(u.username))) ??
          null
        );
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return mockUsers.find((u) => u.id === where.id) ?? null;
      }),
      findMany: vi.fn(async () => mockUsers.filter((u) => u.role === 'SELLER')),
      update: vi.fn(async ({ where }: { where: { id: string } }) => {
        return mockUsers.find((u) => u.id === where.id) ?? mockUsers[1];
      }),
    },
    campaign: {
      findMany: vi.fn(async () => [
        {
          ...mockCampaign,
          expenses: mockExpenses,
        },
      ]),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        where.id === mockCampaign.id ? mockCampaign : null,
      ),
    },
    campaignCombo: {
      findFirst: vi.fn(async ({ where }: { where: { id: string } }) =>
        where.id === 'combo_1' ? mockCampaign.combos[0] : null,
      ),
    },
    sellerCampaignCommission: {
      findUnique: vi.fn(async () => null),
    },
    reservationSession: {
      findMany: vi.fn(async () => []),
    },
    order: {
      findMany: vi.fn(async () => mockOrders),
      findUnique: vi.fn(async () => null),
      groupBy: vi.fn(
        async ({
          where,
        }: {
          where?: { status?: string; campaignId?: { in?: string[] } };
        }) => {
          const filtered = mockOrders.filter((o) => {
            if (where?.status && o.status !== where.status) return false;
            if (where?.campaignId?.in && !where.campaignId.in.includes(o.campaignId)) return false;
            return true;
          });
          const buckets = new Map<
            string,
            {
              campaignId: string;
              channel: string;
              _sum: { totalAmount: number; commissionAmount: number };
              _count: { _all: number };
            }
          >();
          for (const o of filtered) {
            const key = `${o.campaignId}:${o.channel}`;
            const curr = buckets.get(key) ?? {
              campaignId: o.campaignId,
              channel: o.channel,
              _sum: { totalAmount: 0, commissionAmount: 0 },
              _count: { _all: 0 },
            };
            curr._sum.totalAmount += o.totalAmount;
            curr._sum.commissionAmount += o.commissionAmount;
            curr._count._all += 1;
            buckets.set(key, curr);
          }
          return Array.from(buckets.values());
        },
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const created = {
          id: `ord_${mockOrders.length + 1}`,
          publicReference: data.publicReference as string,
          campaignId: data.campaignId as string,
          channel: data.channel as string,
          sellerId: (data.sellerId as string) ?? null,
          status: data.status as string,
          totalAmount: data.totalAmount as number,
          commissionRateBps: (data.commissionRateBps as number) ?? 0,
          commissionAmount: (data.commissionAmount as number) ?? 0,
          netPlatformAmount: (data.netPlatformAmount as number) ?? 0,
          expiresAt: data.expiresAt as Date,
          confirmedAt: (data.confirmedAt as Date) ?? null,
        };
        mockOrders.push(created);
        return created;
      }),
    },
    customer: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async ({ data }: { data: { fullName: string; phone: string; email?: string | null } }) => ({
        id: 'cust_1',
        ...data,
      })),
    },
    participation: {
      findMany: vi.fn(async () => []),
      createMany: vi.fn(async () => ({ count: 2 })),
    },
    payment: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'pay_1',
        ...data,
      })),
    },
    paymentSettings: {
      findUnique: vi.fn(async () => null),
    },
    sellerAccountMovement: {
      findFirst: vi.fn(async () => mockMovements[mockMovements.length - 1] ?? null),
      findMany: vi.fn(async () => [...mockMovements].reverse()),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const m = {
          id: `mov_${mockMovements.length + 1}`,
          sellerId: data.sellerId as string,
          orderId: (data.orderId as string) ?? null,
          type: data.type as string,
          amount: data.amount as number,
          balanceAfter: data.balanceAfter as number,
          notes: (data.notes as string) ?? null,
          createdById: (data.createdById as string) ?? null,
          createdAt: new Date(),
        };
        mockMovements.push(m);
        return m;
      }),
    },
    campaignExpense: {
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const exp = {
          id: `exp_${mockExpenses.length + 1}`,
          campaignId: data.campaignId as string,
          category: data.category as string,
          description: data.description as string,
          amount: data.amount as number,
          createdById: (data.createdById as string) ?? null,
          createdAt: new Date(),
        };
        mockExpenses.push(exp);
        return exp;
      }),
    },
    auditLog: {
      create: vi.fn(async () => ({ id: 'audit_1' })),
    },
  };
  return { prisma: client };
});

vi.mock('../src/core/redis.js', () => ({
  REDIS_PREFIXES: { CACHE: 'premiatico:cache:', RATE: 'premiatico:rate:', JOBS: 'premiatico:jobs:' },
  buildRedisKey: (p: string, s: string) => `${p}${s}`,
  getRedisClient: () => null,
}));

vi.mock('../src/modules/fichas/fichas.service.js', () => ({
  getCampaignNumberDigits: () => 3,
  releaseExpiredReservations: vi.fn(async () => ({ releasedSessions: 0, releasedOrders: 0 })),
  allocateRandomNumbers: vi.fn(async () => ['012', '345']),
}));

let app: ReturnType<(typeof import('../src/server/app.js'))['createApp']>;

beforeAll(async () => {
  process.env.SESSION_SECRET = 'test_session_secret_at_least_32_characters_long';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/premiatico_test';
  const { createApp } = await import('../src/server/app.js');
  app = createApp();
});

beforeEach(() => {
  mockMovements.length = 0;
  mockExpenses.length = 0;
  mockOrders.length = 0;
});

async function loginAs(identifier: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/admin/auth/login').send({ identifier, password });
  expect(res.status).toBe(200);
  return res.body.data.token as string;
}

describe('Sellers POS, RBAC, Ledger & Finance', () => {
  it('blocks SELLER from staff-only routes with 403', async () => {
    const sellerToken = await loginAs('carlos', 'SellerSecret123!');

    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(dashRes.status).toBe(403);

    const financeRes = await request(app)
      .get('/api/v1/admin/finance/campaigns')
      .set('Authorization', `Bearer ${sellerToken}`);
    expect(financeRes.status).toBe(403);
  });

  it('creates CASH and SINPE_MOVIL orders for seller with net ledger tracking', async () => {
    const sellerToken = await loginAs('carlos', 'SellerSecret123!');

    const cashRes = await request(app)
      .post('/api/v1/admin/seller/orders')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        campaignId: 'camp_1',
        comboId: 'combo_1',
        quantity: 1,
        selectionMode: 'RANDOM',
        paymentMethod: 'CASH',
        customer: { fullName: 'Ana Pérez', phone: '88881111' },
      });

    expect(cashRes.status).toBe(201);
    expect(cashRes.body.data.status).toBe('CONFIRMED');
    expect(cashRes.body.data.totalAmount).toBe(5000);
    expect(cashRes.body.data.commissionAmount).toBe(500);
    expect(cashRes.body.data.netPlatformAmount).toBe(4500);
    expect(mockMovements).toHaveLength(1);
    expect(mockMovements[0].balanceAfter).toBe(4500);

    const sinpeRes = await request(app)
      .post('/api/v1/admin/seller/orders')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        campaignId: 'camp_1',
        comboId: 'combo_1',
        quantity: 1,
        selectionMode: 'RANDOM',
        paymentMethod: 'SINPE_MOVIL',
        customer: { fullName: 'Luis Mora', phone: '88882222' },
      });

    expect(sinpeRes.status).toBe(201);
    expect(sinpeRes.body.data.status).toBe('PENDING_PAYMENT');
    expect(sinpeRes.body.data.sinpeInstructions).toBeTruthy();
    expect(sinpeRes.body.data.trackingUrl).toContain('/pedido?ref=');
  });

  it('allows SUPER_ADMIN to record campaign expenses and view net profit', async () => {
    const superToken = await loginAs('superadmin', 'SuperSecret123!');

    const expRes = await request(app)
      .post('/api/v1/admin/finance/campaigns/camp_1/expenses')
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        category: 'PRIZE',
        description: 'Premio principal',
        amount: 100000,
      });

    expect(expRes.status).toBe(201);

    const summaryRes = await request(app)
      .get('/api/v1/admin/finance/campaigns')
      .set('Authorization', `Bearer ${superToken}`);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totals.totalCosts).toBe(100000);
    expect(summaryRes.body.data.totals.netProfit).toBe(-100000);
  });
});
