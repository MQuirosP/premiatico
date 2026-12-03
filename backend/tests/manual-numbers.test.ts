import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  allowManualSelection: true,
  totalFichas: 500, // 3 digits: 000 - 499
  takenNumbers: new Set<string>(['045', '145']),
};

vi.mock('../src/core/prisma.js', () => {
  const client: Record<string, unknown> = {
    $queryRaw: vi.fn(async () => []),
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(client)),
    campaign: {
      findUnique: vi.fn(async () => ({
        id: 'camp_manual',
        title: 'Campaña Manual',
        status: 'ACTIVE',
        endAt: new Date(Date.now() + 86400_000),
        totalFichas: state.totalFichas,
        reservationMinutes: 15,
        maxNumberChanges: 5,
        enableInverseNumbers: false,
        allowManualSelection: state.allowManualSelection,
      })),
    },
    campaignCombo: {
      findFirst: vi.fn(async () => ({
        id: 'combo_3',
        campaignId: 'camp_manual',
        name: 'Combo 3',
        price: 3000,
        passQuantity: 1,
        fichaQuantity: 3,
        isActive: true,
      })),
    },
    reservationSession: {
      findMany: vi.fn(async () => []),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'res_manual_1',
        ...data,
      })),
    },
    order: {
      findMany: vi.fn(async () => []),
    },
    participation: {
      count: vi.fn(async () => state.takenNumbers.size),
      findMany: vi.fn(async ({ where }: { where?: { number?: { in?: string[] } } }) => {
        const list = where?.number?.in;
        if (Array.isArray(list)) {
          return list
            .filter((n) => state.takenNumbers.has(n))
            .map((n) => ({ number: n }));
        }
        return Array.from(state.takenNumbers).map((n) => ({ number: n }));
      }),
      createMany: vi.fn(async ({ data }: { data: Array<{ number: string }> }) => {
        let count = 0;
        for (const row of data) {
          if (!state.takenNumbers.has(row.number)) {
            state.takenNumbers.add(row.number);
            count++;
          }
        }
        return { count };
      }),
    },
  };
  return { prisma: client };
});

vi.mock('../src/core/redis.js', () => ({
  REDIS_PREFIXES: { CACHE: 'premiatico:cache:', RATE: 'premiatico:rate:', JOBS: 'premiatico:jobs:' },
  buildRedisKey: (p: string, s: string) => `${p}${s}`,
  getRedisClient: () => null,
}));

let app: ReturnType<(typeof import('../src/server/app.js'))['createApp']>;

beforeAll(async () => {
  process.env.SESSION_SECRET = 'test_session_secret_at_least_32_characters_long';
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/premiatico_test';
  const { createApp } = await import('../src/server/app.js');
  app = createApp();
});

beforeEach(() => {
  state.allowManualSelection = true;
  state.totalFichas = 500;
  state.takenNumbers = new Set(['045', '145']);
});

describe('Manual Number Selection, Availability & Suffix Search', () => {
  it('checks availability, enforces < totalFichas range, and suggests by last 2 digits', async () => {
    const res = await request(app)
      .post('/api/v1/campaigns/camp_manual/numbers/check')
      .send({ numbers: ['045', '245', '500'] });

    expect(res.status).toBe(200);
    expect(res.body.data.digits).toBe(3);
    expect(res.body.data.allAvailable).toBe(false);

    const [takenItem, freeItem, outOfRangeItem] = res.body.data.results;
    expect(takenItem.valid).toBe(true);
    expect(takenItem.available).toBe(false);
    expect(takenItem.suggestions).toContain('245');

    expect(freeItem.valid).toBe(true);
    expect(freeItem.available).toBe(true);

    expect(outOfRangeItem.valid).toBe(false);
    expect(outOfRangeItem.available).toBe(false);
  });

  it('searches available numbers by last 2 digits (suffix)', async () => {
    const res = await request(app).get('/api/v1/campaigns/camp_manual/numbers/search?suffix=45');
    expect(res.status).toBe(200);
    expect(res.body.data.available).toEqual(['245', '345', '445']);
  });

  it('blocks manual reservation when allowManualSelection is disabled', async () => {
    state.allowManualSelection = false;
    const res = await request(app)
      .post('/api/v1/reservations')
      .send({
        campaignId: 'camp_manual',
        comboId: 'combo_3',
        selectionMode: 'MANUAL',
        selectedNumbers: ['245'],
      });

    expect(res.status).toBe(409);
  });

  it('supports hybrid manual + random reservation and returns 409 with takenNumbers on collision', async () => {
    const okRes = await request(app)
      .post('/api/v1/reservations')
      .send({
        campaignId: 'camp_manual',
        comboId: 'combo_3',
        selectionMode: 'MANUAL',
        selectedNumbers: ['245'],
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.numbers).toContain('245');
    expect(okRes.body.data.numbers).toHaveLength(3);

    const conflictRes = await request(app)
      .post('/api/v1/reservations')
      .send({
        campaignId: 'camp_manual',
        comboId: 'combo_3',
        selectionMode: 'MANUAL',
        selectedNumbers: ['045', '345'],
      });

    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.details.takenNumbers).toEqual(['045']);
  });
});
