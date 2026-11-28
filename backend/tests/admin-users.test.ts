import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const superAdminHash = bcrypt.hashSync('SuperSecret123!', 10);
const operatorHash = bcrypt.hashSync('OperatorSecret123!', 10);

interface MockAdminRecord {
  id: string;
  name: string;
  username: string | null;
  email: string;
  passwordHash: string;
  role: 'SUPER_ADMIN' | 'OPERATOR';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const mockUsers: MockAdminRecord[] = [];

vi.mock('../src/core/prisma.js', () => ({
  prisma: {
    adminUser: {
      findFirst: vi.fn(async ({ where }: { where: { OR: Array<{ email?: string; username?: string }> } }) => {
        const targets = where.OR.flatMap((c) => [c.email, c.username].filter(Boolean));
        return (
          mockUsers.find((u) => targets.includes(u.email) || (u.username && targets.includes(u.username))) ??
          null
        );
      }),
      findUnique: vi.fn(async ({ where, select }: { where: { id: string }; select?: Record<string, boolean> }) => {
        const found = mockUsers.find((u) => u.id === where.id) ?? null;
        if (!found) return null;
        if (!select) return found;
        const projected: Record<string, unknown> = {};
        for (const [key, enabled] of Object.entries(select)) {
          if (enabled) projected[key] = found[key as keyof MockAdminRecord];
        }
        return projected;
      }),
      findMany: vi.fn(async ({ select }: { select?: Record<string, boolean> }) => {
        return mockUsers.map((u) => {
          if (!select) return u;
          const projected: Record<string, unknown> = {};
          for (const [key, enabled] of Object.entries(select)) {
            if (enabled) projected[key] = u[key as keyof MockAdminRecord];
          }
          return projected;
        });
      }),
      count: vi.fn(
        async ({
          where,
        }: {
          where: { id?: { not?: string }; role?: string; isActive?: boolean };
        }) => {
          return mockUsers.filter((u) => {
            if (where.id?.not && u.id === where.id.not) return false;
            if (where.role && u.role !== where.role) return false;
            if (where.isActive !== undefined && u.isActive !== where.isActive) return false;
            return true;
          }).length;
        },
      ),
      create: vi.fn(
        async ({
          data,
          select,
        }: {
          data: Omit<MockAdminRecord, 'id' | 'createdAt' | 'updatedAt'>;
          select?: Record<string, boolean>;
        }) => {
          const created: MockAdminRecord = {
            id: `admin_${mockUsers.length + 1}`,
            ...data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          mockUsers.push(created);
          if (!select) return created;
          const projected: Record<string, unknown> = {};
          for (const [key, enabled] of Object.entries(select)) {
            if (enabled) projected[key] = created[key as keyof MockAdminRecord];
          }
          return projected;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
          select,
        }: {
          where: { id: string };
          data: Partial<MockAdminRecord>;
          select?: Record<string, boolean>;
        }) => {
          const target = mockUsers.find((u) => u.id === where.id);
          if (!target) throw new Error('Not found');
          Object.assign(target, data, { updatedAt: new Date() });
          if (!select) return target;
          const projected: Record<string, unknown> = {};
          for (const [key, enabled] of Object.entries(select)) {
            if (enabled) projected[key] = target[key as keyof MockAdminRecord];
          }
          return projected;
        },
      ),
    },
    auditLog: {
      create: vi.fn(async () => ({ id: 'audit_1' })),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => {
      const { prisma } = await import('../src/core/prisma.js');
      return cb(prisma);
    }),
  },
}));

vi.mock('../src/core/redis.js', () => ({
  REDIS_PREFIXES: { RATE: 'rate', CACHE: 'cache' },
  buildRedisKey: (p: string, k: string) => `premiatico:${p}:${k}`,
  getRedisClient: () => null,
}));

const { createApp } = await import('../src/server/app.js');

describe('Admin Users RBAC & Change Password', () => {
  const app = createApp();

  beforeAll(() => {
    mockUsers.length = 0;
  });

  beforeEach(() => {
    mockUsers.length = 0;
    mockUsers.push(
      {
        id: 'admin_1',
        name: 'Super Admin',
        username: 'superadmin',
        email: 'super@premiatico.com',
        passwordHash: superAdminHash,
        role: 'SUPER_ADMIN',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'admin_2',
        name: 'Operador',
        username: 'operador',
        email: 'op@premiatico.com',
        passwordHash: operatorHash,
        role: 'OPERATOR',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    );
  });

  it('blocks OPERATOR from /api/v1/admin/users with 403', async () => {
    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'op@premiatico.com', password: 'OperatorSecret123!' });
    const cookies = (loginRes.headers['set-cookie'] as unknown as string[]) ?? [];

    const listRes = await request(app).get('/api/v1/admin/users').set('Cookie', cookies);
    expect(listRes.status).toBe(403);
  });

  it('allows SUPER_ADMIN to list, create without leaking passwordHash, and prevents self-deactivation', async () => {
    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'super@premiatico.com', password: 'SuperSecret123!' });
    const cookies = (loginRes.headers['set-cookie'] as unknown as string[]) ?? [];

    const createRes = await request(app)
      .post('/api/v1/admin/users')
      .set('Cookie', cookies)
      .send({
        name: 'Laura Operadora',
        email: 'laura@premiatico.com',
        username: 'laura',
        password: 'LauraPassword123!',
        role: 'OPERATOR',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.user.passwordHash).toBeUndefined();
    expect(createRes.body.data.user.role).toBe('OPERATOR');

    const selfDeactivate = await request(app)
      .patch('/api/v1/admin/users/admin_1')
      .set('Cookie', cookies)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(409);
  });

  it('allows authenticated admin to change own password after verifying currentPassword', async () => {
    const loginRes = await request(app)
      .post('/api/v1/admin/auth/login')
      .send({ email: 'op@premiatico.com', password: 'OperatorSecret123!' });
    const cookies = (loginRes.headers['set-cookie'] as unknown as string[]) ?? [];

    const wrongRes = await request(app)
      .post('/api/v1/admin/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'WrongPassword123!', newPassword: 'NewOperatorPass123!' });
    expect(wrongRes.status).toBe(401);

    const okRes = await request(app)
      .post('/api/v1/admin/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'OperatorSecret123!', newPassword: 'NewOperatorPass123!' });
    expect(okRes.status).toBe(200);
  });
});
