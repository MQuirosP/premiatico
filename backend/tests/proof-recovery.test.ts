import { beforeEach, describe, expect, it, vi } from 'vitest';

const { state, uploadObjectMock, deleteObjectMock } = vi.hoisted(() => {
  const innerState = {
    paymentStatus: 'PENDING' as 'PENDING' | 'UNDER_REVIEW' | 'APPROVED',
    orderStatus: 'PENDING_PAYMENT' as 'PENDING_PAYMENT' | 'UNDER_REVIEW' | 'CONFIRMED',
    reservedUntil: new Date(Date.now() + 600_000) as Date | null,
    proofs: [] as Array<Record<string, unknown>>,
    audits: [] as Array<Record<string, unknown>>,
    reviewNotes: null as string | null,
  };

  return {
    state: innerState,
    uploadObjectMock: vi.fn(async () => undefined),
    deleteObjectMock: vi.fn(async () => undefined),
  };
});

const txMock = {
  $queryRaw: vi.fn(async () => [{ id: 'pay_pending' }]),
  payment: {
    findUnique: vi.fn(async () => ({
      id: 'pay_pending',
      orderId: 'ord_pending',
      amount: 4000,
      method: 'SINPE_MOVIL',
      status: state.paymentStatus,
      order: {
        id: 'ord_pending',
        publicReference: 'PRM-PEND01',
        status: state.orderStatus,
        channel: 'WEB',
        sellerId: null,
        commissionAmount: 0,
        expiresAt: new Date(Date.now() + 600_000),
        customer: { fullName: 'Juan Pérez', email: 'juan@correo.com', phone: '88887777' },
        campaign: { title: 'Campaña Test', slug: 'camp-test' },
        items: [],
        participations: [{ id: 'part_1', number: '00123', status: 'RESERVED' }],
      },
    })),
    update: vi.fn(async ({ data }: { data: { status?: string; reviewNotes?: string | null } }) => {
      if (data.status) state.paymentStatus = data.status as typeof state.paymentStatus;
      if (data.reviewNotes !== undefined) state.reviewNotes = data.reviewNotes;
      return {
        id: 'pay_pending',
        status: state.paymentStatus,
        reviewNotes: state.reviewNotes,
      };
    }),
  },
  order: {
    findUnique: vi.fn(async () => ({
      id: 'ord_pending',
      publicReference: 'PRM-PEND01',
      status: state.orderStatus,
      expiresAt: new Date(Date.now() + 600_000),
      payments: [{ id: 'pay_pending', status: state.paymentStatus }],
    })),
    update: vi.fn(async ({ data }: { data: { status?: string } }) => {
      if (data.status) state.orderStatus = data.status as typeof state.orderStatus;
      return { id: 'ord_pending', status: state.orderStatus };
    }),
  },
  participation: {
    updateMany: vi.fn(async ({ data }: { data: { reservedUntil?: Date | null } }) => {
      if (data.reservedUntil !== undefined) state.reservedUntil = data.reservedUntil;
      return { count: 1 };
    }),
  },
  paymentProof: {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const created = { id: 'proof_1', ...data };
      state.proofs.push(created);
      return created;
    }),
  },
  auditLog: {
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
      state.audits.push(data);
      return data;
    }),
  },
};

vi.mock('../src/core/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    payment: txMock.payment,
    order: txMock.order,
    auditLog: txMock.auditLog,
  },
}));

vi.mock('../src/modules/storage/storage.service.js', () => ({
  uploadObject: uploadObjectMock,
  deleteObject: deleteObjectMock,
  getSignedDownloadUrl: vi.fn(async () => null),
  r2KeyBuilders: {
    paymentProof: (paymentId: string, filename: string) => `proofs/${paymentId}/${filename}`,
  },
}));

vi.mock('../src/modules/notifications/ficha-card.service.js', () => ({
  sendRichOrderEmail: vi.fn(async () => undefined),
}));

vi.mock('../src/modules/notifications/notifications.service.js', () => ({
  sendOrderNotification: vi.fn(async () => undefined),
}));

const { approvePayment, attachAdminPaymentProof } = await import(
  '../src/modules/payments/admin-payments.service.js'
);

const VALID_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('Admin pending payment recovery & direct approval', () => {
  beforeEach(() => {
    state.paymentStatus = 'PENDING';
    state.orderStatus = 'PENDING_PAYMENT';
    state.reservedUntil = new Date(Date.now() + 600_000);
    state.proofs = [];
    state.audits = [];
    state.reviewNotes = null;
    uploadObjectMock.mockClear();
    deleteObjectMock.mockClear();
  });

  it('rejects direct approval of a PENDING payment without reviewNotes', async () => {
    await expect(
      approvePayment({ paymentId: 'pay_pending', adminId: 'admin_1' }),
    ).rejects.toThrow(/mínimo 4 caracteres/i);
    expect(state.paymentStatus).toBe('PENDING');
  });

  it('approves a PENDING payment directly when reviewNotes is provided', async () => {
    const result = await approvePayment({
      paymentId: 'pay_pending',
      adminId: 'admin_1',
      reviewNotes: 'SINPE #948271',
    });

    expect(result.status).toBe('APPROVED');
    expect(state.orderStatus).toBe('CONFIRMED');
    expect(state.reviewNotes).toBe('SINPE #948271');
    expect(state.audits[0]).toMatchObject({
      action: 'PAYMENT_APPROVED',
      metadata: expect.objectContaining({
        approvedWithoutProof: true,
        reviewNotes: 'SINPE #948271',
      }),
    });
  });

  it('attaches proof from admin on PENDING payment, transitions to UNDER_REVIEW, and clears reservedUntil', async () => {
    const res = await attachAdminPaymentProof({
      paymentId: 'pay_pending',
      adminId: 'admin_1',
      file: {
        fieldname: 'proof',
        originalname: 'sinpe.png',
        encoding: '7bit',
        mimetype: 'image/png',
        size: VALID_PNG_BUFFER.length,
        buffer: VALID_PNG_BUFFER,
      } as Express.Multer.File,
    });

    expect(uploadObjectMock).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      proofId: 'proof_1',
      paymentStatus: 'UNDER_REVIEW',
      orderStatus: 'UNDER_REVIEW',
    });
    expect(state.paymentStatus).toBe('UNDER_REVIEW');
    expect(state.orderStatus).toBe('UNDER_REVIEW');
    expect(state.reservedUntil).toBeNull();
    expect(state.audits[0]).toMatchObject({
      action: 'ADMIN_PAYMENT_PROOF_ATTACHED',
    });
  });
});
