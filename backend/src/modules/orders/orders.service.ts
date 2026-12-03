import crypto from 'node:crypto';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { env } from '../../core/env.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';
import { generateStampedPassImage, resolveStickerTemplates } from '../notifications/ficha-card.service.js';
import { hashToken } from '../reservations/reservations.module.js';
import { getPaymentSettings, type SinpeReceiverConfig } from '../settings/payment-settings.module.js';
import { getObjectBuffer, getSignedDownloadUrl } from '../storage/storage.service.js';
import type { createOrderSchema } from './orders.schema.js';

function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signStampedPassDownloadToken(publicReference: string): string {
  return crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(`stamped-pass:${publicReference}`)
    .digest('hex')
    .slice(0, 32);
}

function generatePublicReference(): string {
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `PRM-${code}`;
}

const publicOrderInclude = {
  customer: { select: { fullName: true } },
  campaign: { select: { id: true, title: true, slug: true, status: true, drawAt: true, endAt: true } },
  items: true,
  participations: {
    where: { status: { in: ['RESERVED' as const, 'CONFIRMED' as const] } },
    orderBy: { number: 'asc' as const },
    select: { number: true, status: true },
  },
  payments: {
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true,
      method: true,
      amount: true,
      status: true,
      rejectionReason: true,
    },
  },
};

async function formatPublicOrder(
  order: {
    publicReference: string;
    status: string;
    totalAmount: number;
    expiresAt: Date;
    confirmedAt: Date | null;
    createdAt?: Date;
    sinpeReceiverSnapshotJson?: unknown;
    customer?: { fullName: string } | null;
    campaign: {
      id: string;
      title: string;
      slug: string;
      status?: string;
      drawAt?: Date | null;
      endAt?: Date;
    };
    items: Array<{
      comboNameSnapshot: string;
      passQuantitySnapshot: number;
      fichaQuantitySnapshot: number;
      totalPrice: number;
      passesSnapshotJson: unknown;
    }>;
    participations: Array<{ number: string; status: string }>;
    payments: Array<{
      id: string;
      method: string;
      amount: number;
      status: string;
      rejectionReason: string | null;
    }>;
  },
  options: { includeSensitive?: boolean } = {},
) {
  const includeSensitive = options.includeSensitive ?? true;
  const latestPayment = order.payments[0] ?? null;
  const passDownloads: Array<{ name: string; downloadUrl: string }> = [];
  if (includeSensitive && order.status === 'CONFIRMED' && latestPayment?.status === 'APPROVED') {
    for (const item of order.items) {
      const snapshot = item.passesSnapshotJson as Array<{
        name: string;
        fileKey: string;
      }>;
      if (Array.isArray(snapshot)) {
        for (const p of snapshot) {
          const ext = path.posix.extname(p.fileKey);
          const baseName =
            ext && p.name.toLowerCase().endsWith(ext.toLowerCase())
              ? p.name.slice(0, -ext.length)
              : p.name;
          const downloadFileName = `${baseName}_${order.publicReference}${ext}`;
          const signed = await getSignedDownloadUrl({
            key: p.fileKey,
            expiresInSeconds: 600,
            downloadFileName,
          }).catch(() => null);
          if (signed) {
            passDownloads.push({ name: p.name, downloadUrl: signed.downloadUrl });
          }
        }
      }
    }
  }

  let sinpeInstructions: {
    receiverPhone: string;
    receiverHolder: string;
    receiverBank: string | null;
    instructions: string;
    detailNotice: string | null;
  } | null = null;

  if (includeSensitive && order.status === 'PENDING_PAYMENT') {
    const snap = order.sinpeReceiverSnapshotJson as Partial<SinpeReceiverConfig> | null;
    if (snap?.sinpePhone) {
      sinpeInstructions = {
        receiverPhone: snap.sinpePhone,
        receiverHolder: snap.sinpeHolderName ?? 'Premiático Costa Rica',
        receiverBank: snap.sinpeBankName ?? null,
        instructions: snap.sinpeInstructions ?? '',
        detailNotice: snap.sinpeDetailNotice ?? null,
      };
    } else {
      const fallback = await getPaymentSettings();
      sinpeInstructions = {
        receiverPhone: fallback.sinpePhone,
        receiverHolder: fallback.sinpeHolderName,
        receiverBank: fallback.sinpeBankName,
        instructions: fallback.sinpeInstructions,
        detailNotice: fallback.sinpeDetailNotice,
      };
    }
  }

  return {
    publicReference: order.publicReference,
    status: order.status,
    totalAmount: order.totalAmount,
    expiresAt: order.expiresAt,
    confirmedAt: order.confirmedAt,
    createdAt: order.createdAt ?? order.confirmedAt ?? order.expiresAt,
    customerName: includeSensitive ? (order.customer?.fullName ?? null) : null,
    campaign: order.campaign,
    items: order.items.map((i) => ({
      comboName: i.comboNameSnapshot,
      passQuantity: i.passQuantitySnapshot,
      fichaQuantity: i.fichaQuantitySnapshot,
      totalPrice: i.totalPrice,
    })),
    fichas: order.participations,
    payment: latestPayment
      ? {
          ...latestPayment,
          rejectionReason: includeSensitive ? latestPayment.rejectionReason : null,
        }
      : null,
    passDownloads,
    sinpeInstructions,
  };
}

export async function createOrderFromSession(input: z.infer<typeof createOrderSchema>) {
  const sessionTokenHash = hashToken(input.sessionToken);
  const rawAccessToken = crypto.randomBytes(24).toString('hex');
  const accessTokenHash = hashToken(rawAccessToken);
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedPhone = input.phone.trim();
  const normalizedName =
    input.firstName && input.lastName
      ? `${input.firstName.trim()} ${input.lastName.trim()}`
      : (input.fullName ?? '').trim();

  const sinpeSettings = await getPaymentSettings();
  const sinpeSnapshot: SinpeReceiverConfig = {
    sinpePhone: sinpeSettings.sinpePhone,
    sinpeHolderName: sinpeSettings.sinpeHolderName,
    sinpeBankName: sinpeSettings.sinpeBankName,
    sinpeInstructions: sinpeSettings.sinpeInstructions,
    sinpeDetailNotice: sinpeSettings.sinpeDetailNotice,
  };

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "ReservationSession" WHERE id = ${input.sessionId} FOR UPDATE`;

    const session = await tx.reservationSession.findUnique({
      where: { id: input.sessionId },
      include: {
        campaign: true,
        combo: {
          include: {
            passItems: {
              include: { digitalPass: true },
            },
          },
        },
        order: true,
      },
    });

    if (!session) {
      throw new NotFoundError('Sesión de reserva no encontrada');
    }
    if (session.sessionTokenHash !== sessionTokenHash) {
      throw new UnauthorizedError('Token de sesión inválido');
    }
    if (session.order) {
      throw new ConflictError('Esta sesión de reserva ya generó un pedido');
    }
    if (session.status !== 'ACTIVE' || session.expiresAt <= new Date()) {
      throw new ConflictError('La sesión de reserva ha expirado');
    }
    if (session.campaign.status !== 'ACTIVE' || session.campaign.endAt <= new Date()) {
      throw new ConflictError('La campaña ya no está disponible para compras');
    }

    const participations = await tx.participation.findMany({
      where: {
        reservationSessionId: session.id,
        status: 'RESERVED',
      },
      orderBy: { number: 'asc' },
    });

    const packageCount = Math.max(1, session.packageCount || 1);
    const expectedFichas = session.combo.fichaQuantity * packageCount;

    if (participations.length !== expectedFichas) {
      throw new ConflictError('Las fichas reservadas no coinciden con el combo seleccionado');
    }

    let customer = await tx.customer.findFirst({
      where: { email: normalizedEmail, phone: normalizedPhone },
    });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          fullName: normalizedName,
          email: normalizedEmail,
          phone: normalizedPhone,
        },
      });
    }

    const orderExpiresAt = new Date(
      Date.now() + session.campaign.paymentWindowMinutes * 60_000,
    );

    const totalAmount = session.combo.price * packageCount;
    const totalPasses = session.combo.passQuantity * packageCount;
    const totalFichas = session.combo.fichaQuantity * packageCount;

    const passesSnapshot = session.combo.passItems.map((item) => ({
      digitalPassId: item.digitalPass.id,
      name: item.digitalPass.name,
      fileKey: item.digitalPass.fileKey,
      mimeType: item.digitalPass.mimeType,
      quantity: item.quantity * packageCount,
    }));

    const order = await tx.order.create({
      data: {
        publicReference: generatePublicReference(),
        accessTokenHash,
        customerId: customer.id,
        campaignId: session.campaignId,
        reservationSessionId: session.id,
        status: 'PENDING_PAYMENT',
        totalAmount,
        sinpeReceiverSnapshotJson: sinpeSnapshot as unknown as Prisma.InputJsonValue,
        expiresAt: orderExpiresAt,
        items: {
          create: {
            comboId: session.combo.id,
            comboNameSnapshot: session.combo.name,
            quantity: packageCount,
            unitPrice: session.combo.price,
            passQuantitySnapshot: totalPasses,
            fichaQuantitySnapshot: totalFichas,
            totalPrice: totalAmount,
            passesSnapshotJson: passesSnapshot,
          },
        },
        payments: {
          create: {
            method: 'SINPE_MOVIL',
            amount: totalAmount,
            status: 'PENDING',
          },
        },
      },
      include: {
        items: true,
        payments: true,
        campaign: {
          select: { id: true, title: true, slug: true },
        },
      },
    });

    await tx.reservationSession.update({
      where: { id: session.id },
      data: { status: 'CONVERTED' },
    });

    await tx.participation.updateMany({
      where: {
        reservationSessionId: session.id,
        status: 'RESERVED',
      },
      data: {
        orderId: order.id,
        reservedUntil: orderExpiresAt,
      },
    });

    return {
      orderId: order.id,
      publicReference: order.publicReference,
      accessToken: rawAccessToken,
      status: order.status,
      totalAmount: order.totalAmount,
      expiresAt: order.expiresAt,
      campaign: order.campaign,
      numbers: participations.map((p) => p.number),
      sinpeInstructions: {
        method: 'SINPE Móvil',
        receiverPhone: sinpeSnapshot.sinpePhone,
        receiverHolder: sinpeSnapshot.sinpeHolderName,
        receiverBank: sinpeSnapshot.sinpeBankName,
        detailNotice: sinpeSnapshot.sinpeDetailNotice,
        amount: order.totalAmount,
        referenceNote: order.publicReference,
        instructions: sinpeSnapshot.sinpeInstructions,
      },
    };
  });
}

export async function getPublicOrderByReference(publicReference: string, accessToken: string) {
  const tokenHash = hashToken(accessToken);

  const order = await prisma.order.findUnique({
    where: { publicReference },
    include: publicOrderInclude,
  });

  if (!order || !timingSafeEqualStrings(order.accessTokenHash, tokenHash)) {
    // Anti-enumeration: identical error for missing order or invalid token
    throw new NotFoundError('Pedido no encontrado');
  }

  return formatPublicOrder(order, { includeSensitive: true });
}

export async function lookupPublicOrdersByCustomer(identifier: string) {
  const trimmed = identifier.trim();
  const isEmail = trimmed.includes('@');

  const customerWhere = isEmail
    ? { email: z.string().email('Correo electrónico inválido').toLowerCase().parse(trimmed) }
    : {
        phone: z
          .string()
          .regex(/^[0-9+\-\s]{8,20}$/, 'Teléfono inválido (formato Costa Rica: 8 dígitos)')
          .parse(trimmed),
      };

  const orders = await prisma.order.findMany({
    where: {
      customer: customerWhere,
      OR: [
        {
          campaign: { status: 'ACTIVE' },
          status: { in: ['CONFIRMED', 'UNDER_REVIEW', 'PENDING_PAYMENT'] },
        },
        {
          campaign: { status: { in: ['CLOSED', 'COMPLETED'] } },
          status: { in: ['CONFIRMED', 'UNDER_REVIEW'] },
        },
      ],
    },
    orderBy: { createdAt: 'desc' },
    include: publicOrderInclude,
  });

  return Promise.all(orders.map((order) => formatPublicOrder(order, { includeSensitive: false })));
}

export async function getStampedPassForPublicOrder(
  publicReference: string,
  fichaNumber?: string,
  auth?: { token?: string; dl?: string },
): Promise<{ buffer: Buffer; filename: string }> {
  const order = await prisma.order.findUnique({
    where: { publicReference },
    include: publicOrderInclude,
  });

  const hasValidToken = Boolean(
    order && auth?.token && timingSafeEqualStrings(order.accessTokenHash, hashToken(auth.token)),
  );
  const hasValidSignature = Boolean(
    order && auth?.dl && timingSafeEqualStrings(signStampedPassDownloadToken(publicReference), auth.dl),
  );

  if (!order || (!hasValidToken && !hasValidSignature)) {
    throw new NotFoundError('Pedido no encontrado');
  }

  const latestPayment = order.payments[0] ?? null;
  if (order.status !== 'CONFIRMED' || latestPayment?.status !== 'APPROVED') {
    throw new ConflictError('El pase estará disponible cuando el pago sea aprobado');
  }

  if (fichaNumber) {
    const ownsFicha = order.participations.some(
      (p) => p.status === 'CONFIRMED' && p.number === fichaNumber,
    );
    if (!ownsFicha) {
      throw new NotFoundError('Ficha no encontrado en este pedido');
    }
  }

  const passSnapshots = order.items.flatMap((item) =>
    Array.isArray(item.passesSnapshotJson)
      ? (item.passesSnapshotJson as Array<{
          digitalPassId?: string;
          name?: string;
          fileKey?: string;
          mimeType?: string;
        }>)
      : [],
  );

  const { passTemplate, fichaTemplate } = await resolveStickerTemplates(passSnapshots);
  const selectedTemplate = fichaNumber ? fichaTemplate ?? passTemplate : passTemplate ?? fichaTemplate;

  if (!selectedTemplate?.fileKey) {
    throw new NotFoundError('Este pedido no tiene un pase de imagen configurable');
  }

  const templateBuffer = await getObjectBuffer(selectedTemplate.fileKey);
  const stampText = fichaNumber || order.publicReference;
  const buffer = await generateStampedPassImage({
    templateBuffer,
    text: stampText,
  });

  const safeLabel = (selectedTemplate.name || (fichaNumber ? 'Ficha' : 'Pase')).replace(/[^a-zA-Z0-9_-]+/g, '_');
  const filename = fichaNumber
    ? `${safeLabel}_${order.publicReference}_${fichaNumber}.png`
    : `${safeLabel}_${order.publicReference}.png`;

  return { buffer, filename };
}

export async function cancelPendingOrder(publicReference: string, accessToken: string) {
  const tokenHash = hashToken(accessToken);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE "publicReference" = ${publicReference} FOR UPDATE`;

    const order = await tx.order.findUnique({
      where: { publicReference },
    });

    if (!order || !timingSafeEqualStrings(order.accessTokenHash, tokenHash)) {
      throw new NotFoundError('Pedido no encontrado');
    }

    if (order.status !== 'PENDING_PAYMENT') {
      throw new ConflictError('Solo se pueden cancelar pedidos pendientes de pago');
    }

    await tx.participation.updateMany({
      where: {
        orderId: order.id,
        status: 'RESERVED',
      },
      data: {
        status: 'RELEASED',
        reservedUntil: null,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' },
    });

    await tx.payment.updateMany({
      where: {
        orderId: order.id,
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
        rejectionReason: 'Cancelado por el cliente',
      },
    });

    return { cancelled: true, publicReference: order.publicReference };
  });
}
