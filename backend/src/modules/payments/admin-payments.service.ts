import { Prisma } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors.js';
import { sliceCursorPage, type CursorPage } from '../../core/pagination.js';
import { prisma } from '../../core/prisma.js';
import { recordAuditLog } from '../audit/audit.service.js';
import { refreshCampaignFinancialSnapshot } from '../finance/campaign-snapshot.service.js';
import { sendRichOrderEmail } from '../notifications/ficha-card.service.js';
import { sendOrderNotification } from '../notifications/notifications.service.js';
import { appendSellerMovement } from '../sellers/sellers.service.js';
import {
  deleteObject,
  getSignedDownloadUrl,
  r2KeyBuilders,
  uploadObject,
} from '../storage/storage.service.js';
import { validateProofFile } from './payments.module.js';

export interface ListAdminPaymentsOptions {
  status?: string;
  campaign?: string;
  channel?: string;
  q?: string;
  limit?: number;
  cursor?: string;
}

export async function listAdminPayments(
  input?: string | ListAdminPaymentsOptions,
) {
  const opts: ListAdminPaymentsOptions =
    typeof input === 'string' ? { status: input } : (input ?? {});

  const limit = opts.limit ?? 20;
  const conditions: Prisma.PaymentWhereInput[] = [];

  if (opts.status === 'APPROVED') {
    conditions.push({ status: 'APPROVED', order: { status: 'CONFIRMED' } });
  } else if (opts.status === 'CANCELLED') {
    conditions.push({ order: { status: 'CANCELLED' } });
  } else if (opts.status === 'REJECTED') {
    conditions.push({ status: 'REJECTED', order: { status: { not: 'CANCELLED' } } });
  } else if (opts.status && opts.status !== 'ALL') {
    conditions.push({ status: opts.status as never });
  }

  if (opts.campaign === 'ACTIVE_ONLY') {
    conditions.push({ order: { campaign: { status: 'ACTIVE' } } });
  } else if (opts.campaign && opts.campaign !== 'ALL') {
    conditions.push({ order: { campaign: { slug: opts.campaign } } });
  }

  if (opts.channel === 'WEB') {
    conditions.push({ order: { channel: 'WEB' } });
  } else if (opts.channel === 'ALL_SELLERS') {
    conditions.push({ order: { channel: 'SELLER' } });
  } else if (opts.channel === 'PARTNER') {
    conditions.push({ order: { channel: 'PARTNER' } });
  } else if (opts.channel?.startsWith('SELLER:')) {
    const sellerId = opts.channel.slice(7);
    if (sellerId) {
      conditions.push({ order: { channel: 'SELLER', sellerId } });
    }
  }

  const q = opts.q?.trim();
  if (q) {
    conditions.push({
      order: {
        OR: [
          { publicReference: { contains: q, mode: 'insensitive' } },
          { customer: { fullName: { contains: q, mode: 'insensitive' } } },
          { customer: { phone: { contains: q, mode: 'insensitive' } } },
          { customer: { email: { contains: q, mode: 'insensitive' } } },
          { seller: { name: { contains: q, mode: 'insensitive' } } },
        ],
      },
    });
  }

  const where: Prisma.PaymentWhereInput | undefined =
    conditions.length > 0 ? { AND: conditions } : undefined;

  const rows = await prisma.payment.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(opts.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    include: {
      order: {
        include: {
          customer: { select: { fullName: true, email: true, phone: true } },
          campaign: { select: { title: true, slug: true, status: true } },
          seller: { select: { id: true, name: true } },
          items: { select: { comboNameSnapshot: true, fichaQuantitySnapshot: true } },
          participations: {
            where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
            orderBy: { number: 'asc' },
            select: { number: true, status: true },
          },
        },
      },
      proofs: true,
    },
  });

  const page = sliceCursorPage(rows, limit);

  const items = await Promise.all(
    page.items.map(async (p) => ({
      ...p,
      proofs: await Promise.all(
        p.proofs.map(async (proof) => {
          const signed = await getSignedDownloadUrl({
            key: proof.storageKey,
            expiresInSeconds: 300,
          }).catch(() => null);
          return {
            ...proof,
            signedUrl: signed?.downloadUrl ?? null,
          };
        }),
      ),
    })),
  );

  return {
    items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  } satisfies CursorPage<(typeof items)[number]>;
}

export async function approvePayment(params: {
  paymentId: string;
  adminId: string;
  reviewNotes?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${params.paymentId} FOR UPDATE`;

    const payment = await tx.payment.findUnique({
      where: { id: params.paymentId },
      include: {
        order: {
          include: {
            customer: true,
            campaign: true,
            items: true,
            participations: {
              where: { status: 'RESERVED' },
              orderBy: { number: 'asc' },
            },
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundError('Pago no encontrado');
    }

    const isPendingDirectApproval = payment.status === 'PENDING';
    if (payment.status !== 'UNDER_REVIEW' && !isPendingDirectApproval) {
      throw new ConflictError(`No se puede aprobar un pago en estado ${payment.status}`);
    }

    const trimmedNotes = params.reviewNotes?.trim();
    if (isPendingDirectApproval && (!trimmedNotes || trimmedNotes.length < 4)) {
      throw new ValidationError(
        'Para aprobar un pago pendiente sin archivo debés indicar el número de comprobante o una nota (mínimo 4 caracteres)',
      );
    }

    const validOrderStatuses = isPendingDirectApproval
      ? ['UNDER_REVIEW', 'PENDING_PAYMENT']
      : ['UNDER_REVIEW'];
    if (!validOrderStatuses.includes(payment.order.status)) {
      throw new ConflictError(`El pedido se encuentra en estado ${payment.order.status}`);
    }

    if (isPendingDirectApproval && payment.order.participations.length === 0) {
      throw new ConflictError(
        'Las fichas de este pedido ya no están reservadas; no se puede aprobar directamente',
      );
    }

    const now = new Date();

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'APPROVED',
        reviewedById: params.adminId,
        reviewedAt: now,
        reviewNotes: trimmedNotes ?? null,
      },
    });

    await tx.order.update({
      where: { id: payment.order.id },
      data: {
        status: 'CONFIRMED',
        confirmedAt: now,
      },
    });

    await tx.participation.updateMany({
      where: {
        orderId: payment.order.id,
        status: 'RESERVED',
      },
      data: {
        status: 'CONFIRMED',
        confirmedAt: now,
        reservedUntil: null,
      },
    });

    if (
      payment.order.channel === 'SELLER' &&
      payment.order.sellerId &&
      payment.method === 'SINPE_MOVIL' &&
      payment.order.commissionAmount > 0
    ) {
      await appendSellerMovement(tx, {
        sellerId: payment.order.sellerId,
        orderId: payment.order.id,
        type: 'SINPE_COMMISSION',
        amount: -payment.order.commissionAmount,
        notes: `Comisión SINPE QR ${payment.order.publicReference}`,
        createdById: params.adminId,
      });
    }

    await recordAuditLog(
      {
        actorId: params.adminId,
        action: 'PAYMENT_APPROVED',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: {
          orderId: payment.order.id,
          publicReference: payment.order.publicReference,
          amount: payment.amount,
          ...(isPendingDirectApproval
            ? { approvedWithoutProof: true, reviewNotes: trimmedNotes }
            : {}),
        },
      },
      tx,
    );

    return {
      payment: updatedPayment,
      order: payment.order,
      confirmedAt: now,
    };
  });

  await refreshCampaignFinancialSnapshot(result.order.campaignId);

  await sendRichOrderEmail({
    order: result.order,
    type: 'PAYMENT_CONFIRMED',
    eventDate: result.confirmedAt,
  });

  return result.payment;
}

export async function attachAdminPaymentProof(params: {
  paymentId: string;
  adminId: string;
  file?: Express.Multer.File;
}) {
  const file = validateProofFile(params.file);

  const existing = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    include: {
      order: {
        include: {
          customer: true,
          campaign: { select: { title: true } },
          items: true,
          participations: {
            where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
            orderBy: { number: 'asc' },
            select: { number: true },
          },
        },
      },
    },
  });

  if (!existing) {
    throw new NotFoundError('Pago no encontrado');
  }

  if (existing.status !== 'PENDING' && existing.status !== 'UNDER_REVIEW') {
    throw new ConflictError(`No se puede adjuntar comprobante a un pago en estado ${existing.status}`);
  }

  if (existing.order.status !== 'PENDING_PAYMENT' && existing.order.status !== 'UNDER_REVIEW') {
    throw new ConflictError(`El pedido se encuentra en estado ${existing.order.status}`);
  }

  const storageKey = r2KeyBuilders.paymentProof(existing.id, file.originalname);
  await uploadObject({
    key: storageKey,
    body: file.buffer,
    contentType: file.mimetype,
  });

  const result = await prisma
    .$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${params.paymentId} FOR UPDATE`;

      const fresh = await tx.payment.findUnique({
        where: { id: params.paymentId },
        include: { order: true },
      });

      if (!fresh) {
        throw new NotFoundError('Pago no encontrado');
      }

      if (fresh.status !== 'PENDING' && fresh.status !== 'UNDER_REVIEW') {
        throw new ConflictError(`No se puede adjuntar comprobante a un pago en estado ${fresh.status}`);
      }

      if (fresh.order.status !== 'PENDING_PAYMENT' && fresh.order.status !== 'UNDER_REVIEW') {
        throw new ConflictError(`El pedido se encuentra en estado ${fresh.order.status}`);
      }

      const proof = await tx.paymentProof.create({
        data: {
          paymentId: fresh.id,
          storageKey,
          mimeType: file.mimetype,
          fileSize: file.size,
        },
      });

      const wasPending = fresh.status === 'PENDING';

      if (wasPending) {
        await tx.payment.update({
          where: { id: fresh.id },
          data: { status: 'UNDER_REVIEW' },
        });
      }

      if (fresh.order.status === 'PENDING_PAYMENT') {
        await tx.order.update({
          where: { id: fresh.order.id },
          data: { status: 'UNDER_REVIEW' },
        });
      }

      await tx.participation.updateMany({
        where: {
          orderId: fresh.order.id,
          status: 'RESERVED',
        },
        data: { reservedUntil: null },
      });

      await recordAuditLog(
        {
          actorId: params.adminId,
          action: 'ADMIN_PAYMENT_PROOF_ATTACHED',
          entityType: 'Payment',
          entityId: fresh.id,
          metadata: {
            orderId: fresh.order.id,
            publicReference: fresh.order.publicReference,
            proofId: proof.id,
            previousStatus: fresh.status,
          },
        },
        tx,
      );

      return { proof, wasPending };
    })
    .catch(async (err) => {
      await deleteObject(storageKey).catch(() => undefined);
      throw err;
    });

  if (result.wasPending) {
    await sendRichOrderEmail({
      order: existing.order,
      type: 'PROOF_RECEIVED',
      eventDate: new Date(),
    }).catch(() => undefined);
  }

  return {
    proofId: result.proof.id,
    paymentStatus: 'UNDER_REVIEW',
    orderStatus: 'UNDER_REVIEW',
  };
}

export async function rejectPayment(params: {
  paymentId: string;
  adminId: string;
  rejectionReason: string;
  reviewNotes?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Payment" WHERE id = ${params.paymentId} FOR UPDATE`;

    const payment = await tx.payment.findUnique({
      where: { id: params.paymentId },
      include: {
        order: {
          include: {
            customer: true,
            campaign: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundError('Pago no encontrado');
    }

    if (payment.status !== 'UNDER_REVIEW' && payment.status !== 'PENDING') {
      throw new ConflictError(`No se puede rechazar un pago en estado ${payment.status}`);
    }

    if (
      payment.order.status !== 'PENDING_PAYMENT' &&
      payment.order.status !== 'UNDER_REVIEW'
    ) {
      throw new ConflictError(
        `No se puede rechazar un pedido en estado ${payment.order.status}`,
      );
    }

    const now = new Date();

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'REJECTED',
        reviewedById: params.adminId,
        reviewedAt: now,
        rejectionReason: params.rejectionReason,
        reviewNotes: params.reviewNotes ?? null,
      },
    });

    await tx.order.update({
      where: { id: payment.order.id },
      data: {
        status: 'REJECTED',
      },
    });

    await tx.participation.updateMany({
      where: {
        orderId: payment.order.id,
        status: 'RESERVED',
      },
      data: {
        status: 'RELEASED',
        reservedUntil: null,
      },
    });

    await recordAuditLog(
      {
        actorId: params.adminId,
        action: 'PAYMENT_REJECTED',
        entityType: 'Payment',
        entityId: payment.id,
        metadata: {
          orderId: payment.order.id,
          publicReference: payment.order.publicReference,
          reason: params.rejectionReason,
        },
      },
      tx,
    );

    return {
      payment: updatedPayment,
      order: payment.order,
    };
  });

  if (result.order.customer.email) {
    const safeName = result.order.customer.fullName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    const safeRef = result.order.publicReference
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const safeReason = params.rejectionReason
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    await sendOrderNotification({
      orderId: result.order.id,
      type: 'PAYMENT_REJECTED',
      recipientEmail: result.order.customer.email,
      subject: `Actualización de tu pedido ${result.order.publicReference} — Premiático`,
      html: `<p>Hola ${safeName},</p>
      <p>No pudimos confirmar tu pago para el pedido <strong>${safeRef}</strong>.</p>
      <p><strong>Motivo:</strong> ${safeReason}</p>
      <p>Las fichas asociadas fueron liberadas. Si creés que hubo un error, contactanos para ayudarte.</p>`,
    });
  }

  await refreshCampaignFinancialSnapshot(result.order.campaignId);

  return result.payment;
}
