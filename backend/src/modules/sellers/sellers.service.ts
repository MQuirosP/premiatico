import crypto from 'node:crypto';
import { AdminRole, Prisma, SellerMovementType } from '@prisma/client';
import { env } from '../../core/env.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../core/errors.js';
import { sliceCursorPage } from '../../core/pagination.js';
import { prisma } from '../../core/prisma.js';
import { recordAuditLog } from '../audit/audit.service.js';
import {
  allocateManualNumbers,
  allocateRandomNumbers,
  getCampaignNumberDigits,
  releaseExpiredReservations,
} from '../fichas/fichas.service.js';
import { refreshCampaignFinancialSnapshot } from '../finance/campaign-snapshot.service.js';
import { sendRichOrderEmail } from '../notifications/ficha-card.service.js';
import { cancelOrderTransactional } from '../orders/order-cancel.service.js';
import { hashToken } from '../reservations/reservations.module.js';
import { getPaymentSettings } from '../settings/payment-settings.module.js';
import { deleteObject, r2KeyBuilders, uploadObject } from '../storage/storage.service.js';
import type {
  CreateSellerMovementInput,
  CreateSellerOrderInput,
  SellerReportQuery,
} from './sellers.schema.js';

function generatePublicReference(): string {
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `PRM-${code}`;
}

function buildTrackingUrl(publicReference: string, accessToken: string): string {
  const baseUrl = (env.FRONTEND_URL ?? 'https://premiatico.mquirosp78.workers.dev').replace(
    /\/$/,
    '',
  );
  return `${baseUrl}/pedido?ref=${encodeURIComponent(publicReference)}&token=${encodeURIComponent(accessToken)}`;
}

export async function appendSellerMovement(
  tx: Prisma.TransactionClient,
  params: {
    sellerId: string;
    campaignId?: string | null;
    orderId?: string | null;
    type: SellerMovementType;
    amount: number;
    notes?: string | null;
    reversedMovementId?: string | null;
    createdById?: string | null;
  },
) {
  await tx.$queryRaw`SELECT id FROM "AdminUser" WHERE id = ${params.sellerId} FOR UPDATE`;

  let resolvedCampaignId = params.campaignId ?? null;
  if (!resolvedCampaignId && params.orderId) {
    const orderRef = await tx.order.findUnique({
      where: { id: params.orderId },
      select: { campaignId: true },
    });
    resolvedCampaignId = orderRef?.campaignId ?? null;
  }

  const lastMovement = await tx.sellerAccountMovement.findFirst({
    where: { sellerId: params.sellerId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { balanceAfter: true },
  });

  const previousBalance = lastMovement?.balanceAfter ?? 0;
  const balanceAfter = previousBalance + params.amount;

  const movement = await tx.sellerAccountMovement.create({
    data: {
      sellerId: params.sellerId,
      campaignId: resolvedCampaignId,
      orderId: params.orderId ?? null,
      type: params.type,
      amount: params.amount,
      balanceAfter,
      notes: params.notes ?? null,
      reversedMovementId: params.reversedMovementId ?? null,
      createdById: params.createdById ?? null,
    },
  });

  if (params.type === 'OPENING_FUND') {
    await tx.adminUser.update({
      where: { id: params.sellerId },
      data: { cashFundAmount: { increment: Math.abs(params.amount) } },
    });
  } else if (params.type === 'FUND_RETURN') {
    const seller = await tx.adminUser.findUnique({
      where: { id: params.sellerId },
      select: { cashFundAmount: true },
    });
    const nextFund = Math.max(0, (seller?.cashFundAmount ?? 0) - Math.abs(params.amount));
    await tx.adminUser.update({
      where: { id: params.sellerId },
      data: { cashFundAmount: nextFund },
    });
  }

  return movement;
}

export async function listActivePosCampaigns() {
  const now = new Date();
  const campaigns = await prisma.campaign.findMany({
    where: {
      status: 'ACTIVE',
      startAt: { lte: now },
      endAt: { gte: now },
    },
    orderBy: { endAt: 'asc' },
    include: {
      combos: {
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }],
      },
      _count: {
        select: {
          participations: { where: { status: { in: ['RESERVED', 'CONFIRMED'] } } },
        },
      },
    },
  });

  return campaigns.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    totalFichas: c.totalFichas,
    digits: getCampaignNumberDigits(c.totalFichas),
    enableInverseNumbers: c.enableInverseNumbers,
    allowManualSelection: c.allowManualSelection,
    maxRegenerations: c.maxNumberChanges,
    endAt: c.endAt,
    drawAt: c.drawAt,
    remainingFichas: Math.max(0, c.totalFichas - c._count.participations),
    combos: c.combos.map((combo) => ({
      id: combo.id,
      name: combo.name,
      description: combo.description,
      price: combo.price,
      passQuantity: combo.passQuantity,
      fichaQuantity: combo.fichaQuantity,
      badgeLabel: combo.badgeLabel,
    })),
  }));
}

export async function previewSellerRandomNumbers(params: {
  campaignId: string;
  fichaQuantity: number;
  includeInverse: boolean;
}) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: params.campaignId },
    select: {
      id: true,
      status: true,
      totalFichas: true,
      enableInverseNumbers: true,
    },
  });
  if (!campaign || campaign.status !== 'ACTIVE') {
    throw new NotFoundError('Campaña activa no encontrada');
  }

  const baseCount = Math.max(1, Math.min(100, Math.trunc(params.fichaQuantity)));
  const applyInverse = Boolean(params.includeInverse && campaign.enableInverseNumbers);
  const targetTotal = applyInverse ? baseCount * 2 : baseCount;
  const digits = getCampaignNumberDigits(campaign.totalFichas);
  const maxPool = Math.min(100000, Math.max(10, campaign.totalFichas));

  const takenRows = await prisma.participation.findMany({
    where: {
      campaignId: campaign.id,
      status: { in: ['RESERVED', 'CONFIRMED'] },
    },
    select: { number: true },
  });
  const taken = new Set(takenRows.map((r) => r.number));
  const chosen: string[] = [];
  const chosenSet = new Set<string>();
  const maxAttempts = Math.min(2500, targetTotal * 80);

  if (applyInverse) {
    for (let i = 0; i < maxAttempts && chosen.length < baseCount * 2; i += 1) {
      const num = String(crypto.randomInt(0, maxPool)).padStart(digits, '0');
      if (taken.has(num) || chosenSet.has(num)) continue;
      const inv = num.split('').reverse().join('');
      const invVal = Number.parseInt(inv, 10);
      if (inv === num || invVal < 0 || invVal >= maxPool) continue;
      if (taken.has(inv) || chosenSet.has(inv)) continue;
      chosenSet.add(num);
      chosenSet.add(inv);
      chosen.push(num, inv);
    }
  }

  for (let i = 0; i < maxAttempts && chosen.length < targetTotal; i += 1) {
    const num = String(crypto.randomInt(0, maxPool)).padStart(digits, '0');
    if (taken.has(num) || chosenSet.has(num)) continue;
    chosenSet.add(num);
    chosen.push(num);
  }

  return { numbers: chosen };
}

export async function createSellerOrder(params: {
  sellerId: string;
  sellerName: string;
  input: CreateSellerOrderInput;
}) {
  const { input, sellerId } = params;
  const sinpeSettings = await getPaymentSettings();

  if (input.idempotencyKey) {
    const existing = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: {
        participations: {
          where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
          orderBy: { number: 'asc' },
          select: { number: true },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (existing) {
      throw new ConflictError(
        `Esta venta ya fue registrada con la referencia ${existing.publicReference}`,
      );
    }
  }

  const accessToken = crypto.randomBytes(24).toString('hex');
  const accessTokenHash = hashToken(accessToken);

  const txResult = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Campaign" WHERE id = ${input.campaignId} FOR UPDATE`;

    await releaseExpiredReservations(input.campaignId, tx);

    const campaign = await tx.campaign.findUnique({
      where: { id: input.campaignId },
    });
    if (!campaign) {
      throw new NotFoundError('Campaña no encontrada');
    }
    if (campaign.status !== 'ACTIVE') {
      throw new ConflictError('La campaña no está activa para ventas');
    }
    const currentTime = new Date();
    if (campaign.startAt > currentTime || campaign.endAt < currentTime) {
      throw new ConflictError('La campaña no se encuentra dentro de su período de ventas');
    }

    const combo = await tx.campaignCombo.findFirst({
      where: { id: input.comboId, campaignId: campaign.id, isActive: true },
      include: {
        passItems: {
          include: {
            digitalPass: {
              select: { id: true, name: true, kind: true, fileKey: true },
            },
          },
        },
      },
    });
    if (!combo) {
      throw new NotFoundError('Combo no encontrado o inactivo');
    }

    const seller = await tx.adminUser.findUnique({
      where: { id: sellerId },
      select: { id: true, name: true, isActive: true, defaultCommissionBps: true },
    });
    if (!seller || !seller.isActive) {
      throw new ForbiddenError('Usuario vendedor inactivo');
    }

    const override = await tx.sellerCampaignCommission.findUnique({
      where: {
        sellerId_campaignId: {
          sellerId,
          campaignId: campaign.id,
        },
      },
      select: { commissionBps: true },
    });

    const commissionRateBps = override?.commissionBps ?? seller.defaultCommissionBps ?? 0;

    const baseFichas = combo.fichaQuantity * input.quantity;
    if (input.includeInverse && !campaign.enableInverseNumbers) {
      throw new ValidationError('Esta campaña no tiene habilitada la opción de inversos');
    }

    const packageCount = input.includeInverse ? input.quantity * 2 : input.quantity;
    const totalAmount = combo.price * packageCount;

    const commissionAmount = Math.round((totalAmount * commissionRateBps) / 10000);
    const netPlatformAmount = totalAmount - commissionAmount;

    const totalFichasNeeded = combo.fichaQuantity * packageCount;

    const now = new Date();
    const isCash = input.paymentMethod === 'CASH';
    const expiresAt = isCash
      ? now
      : new Date(now.getTime() + campaign.paymentWindowMinutes * 60_000);

    let customer = await tx.customer.findFirst({
      where: { phone: input.customer.phone },
    });
    if (!customer) {
      customer = await tx.customer.create({
        data: {
          fullName: input.customer.fullName,
          phone: input.customer.phone,
          email: input.customer.email ?? null,
        },
      });
    } else if (input.customer.email && !customer.email) {
      customer = await tx.customer.update({
        where: { id: customer.id },
        data: { email: input.customer.email, fullName: input.customer.fullName },
      });
    }

    const publicReference = generatePublicReference();

    const order = await tx.order.create({
      data: {
        publicReference,
        accessTokenHash,
        customerId: customer.id,
        campaignId: campaign.id,
        channel: 'SELLER',
        sellerId: seller.id,
        idempotencyKey: input.idempotencyKey ?? null,
        commissionRateBps,
        commissionAmount,
        netPlatformAmount,
        status: isCash ? 'CONFIRMED' : 'PENDING_PAYMENT',
        totalAmount,
        sinpeReceiverSnapshotJson: isCash
          ? Prisma.DbNull
          : ({
              sinpePhone: sinpeSettings.sinpePhone,
              sinpeHolderName: sinpeSettings.sinpeHolderName,
              sinpeBankName: sinpeSettings.sinpeBankName,
              sinpeInstructions: sinpeSettings.sinpeInstructions,
              sinpeDetailNotice: sinpeSettings.sinpeDetailNotice,
            } as Prisma.InputJsonValue),
        expiresAt,
        confirmedAt: isCash ? now : null,
        items: {
          create: {
            comboId: combo.id,
            comboNameSnapshot: combo.name,
            quantity: input.quantity,
            unitPrice: combo.price,
            passQuantitySnapshot: combo.passQuantity,
            fichaQuantitySnapshot: combo.fichaQuantity,
            totalPrice: totalAmount,
            passesSnapshotJson: combo.passItems.map((pi) => ({
              digitalPassId: pi.digitalPass.id,
              name: pi.digitalPass.name,
              kind: pi.digitalPass.kind,
              fileKey: pi.digitalPass.fileKey,
              quantity: pi.quantity * packageCount,
            })) as Prisma.InputJsonValue,
          },
        },
      },
    });

    if (input.selectionMode === 'MANUAL' && !campaign.allowManualSelection) {
      throw new ConflictError('Esta campaña solo permite asignación aleatoria de números');
    }

    if (
      input.selectionMode === 'MANUAL' &&
      (!Array.isArray(input.selectedNumbers) || input.selectedNumbers.length === 0)
    ) {
      throw new ValidationError('Seleccioná al menos un número o cambiá a modo Aleatorio');
    }

    const useManual =
      input.selectionMode === 'MANUAL' &&
      Array.isArray(input.selectedNumbers) &&
      input.selectedNumbers.length > 0;

    let numbers: string[];
    if (useManual) {
      const baseSelection = input.selectedNumbers!.slice(0, baseFichas);
      let combinedSelection = [...baseSelection];
      if (input.includeInverse) {
        const digits = getCampaignNumberDigits(campaign.totalFichas);
        const maxPool = Math.min(100000, Math.max(10, campaign.totalFichas));
        const seen = new Set(
          baseSelection.map((n) => String(Number.parseInt(n, 10)).padStart(digits, '0')),
        );
        for (const raw of baseSelection) {
          const padded = String(Number.parseInt(raw, 10)).padStart(digits, '0');
          const inv = padded.split('').reverse().join('');
          const invNum = Number.parseInt(inv, 10);
          if (inv !== padded && !seen.has(inv) && invNum >= 0 && invNum < maxPool) {
            seen.add(inv);
            combinedSelection.push(inv);
          }
        }
      }
      numbers = await allocateManualNumbers({
        tx,
        campaignId: campaign.id,
        totalFichas: campaign.totalFichas,
        expectedQuantity: totalFichasNeeded,
        selectedNumbers: combinedSelection,
        fillRemainingRandom: true,
        orderId: order.id,
        status: isCash ? 'CONFIRMED' : 'RESERVED',
        reservedUntil: isCash ? null : expiresAt,
        confirmedAt: isCash ? now : null,
      });
    } else if (
      input.selectionMode === 'RANDOM' &&
      Array.isArray(input.selectedNumbers) &&
      input.selectedNumbers.length > 0
    ) {
      numbers = await allocateManualNumbers({
        tx,
        campaignId: campaign.id,
        totalFichas: campaign.totalFichas,
        expectedQuantity: totalFichasNeeded,
        selectedNumbers: input.selectedNumbers.slice(0, totalFichasNeeded),
        fillRemainingRandom: true,
        orderId: order.id,
        status: isCash ? 'CONFIRMED' : 'RESERVED',
        reservedUntil: isCash ? null : expiresAt,
        confirmedAt: isCash ? now : null,
      });
    } else if (input.includeInverse) {
      const digits = getCampaignNumberDigits(campaign.totalFichas);
      const maxPool = Math.min(100000, Math.max(10, campaign.totalFichas));
      const takenRows = await tx.participation.findMany({
        where: {
          campaignId: campaign.id,
          status: { in: ['RESERVED', 'CONFIRMED'] },
        },
        select: { number: true },
      });
      const taken = new Set(takenRows.map((r) => r.number));
      const chosenPairs: string[] = [];
      const chosenSet = new Set<string>();
      const maxAttempts = Math.min(2000, baseFichas * 80);

      for (let i = 0; i < maxAttempts && chosenPairs.length < baseFichas * 2; i += 1) {
        const num = String(crypto.randomInt(0, maxPool)).padStart(digits, '0');
        if (taken.has(num) || chosenSet.has(num)) continue;
        const inv = num.split('').reverse().join('');
        const invVal = Number.parseInt(inv, 10);
        if (inv === num || invVal < 0 || invVal >= maxPool) continue;
        if (taken.has(inv) || chosenSet.has(inv)) continue;
        chosenSet.add(num);
        chosenSet.add(inv);
        chosenPairs.push(num, inv);
      }

      numbers = await allocateManualNumbers({
        tx,
        campaignId: campaign.id,
        totalFichas: campaign.totalFichas,
        expectedQuantity: totalFichasNeeded,
        selectedNumbers: chosenPairs,
        fillRemainingRandom: true,
        orderId: order.id,
        status: isCash ? 'CONFIRMED' : 'RESERVED',
        reservedUntil: isCash ? null : expiresAt,
        confirmedAt: isCash ? now : null,
      });
    } else {
      numbers = await allocateRandomNumbers({
        tx,
        campaignId: campaign.id,
        totalFichas: campaign.totalFichas,
        quantity: totalFichasNeeded,
        orderId: order.id,
        status: isCash ? 'CONFIRMED' : 'RESERVED',
        reservedUntil: isCash ? null : expiresAt,
        confirmedAt: isCash ? now : null,
      });
    }

    const payment = await tx.payment.create({
      data: {
        orderId: order.id,
        method: isCash ? 'CASH' : 'SINPE_MOVIL',
        amount: totalAmount,
        status: isCash ? 'APPROVED' : 'PENDING',
        reviewedById: isCash ? seller.id : null,
        reviewedAt: isCash ? now : null,
        reviewNotes: isCash
          ? `Cobro en efectivo por vendedor (${seller.name})`
          : `Generado por vendedor (${seller.name}) para cobro SINPE QR`,
      },
    });

    if (isCash && netPlatformAmount !== 0) {
      await appendSellerMovement(tx, {
        sellerId: seller.id,
        orderId: order.id,
        type: 'CASH_SALE',
        amount: netPlatformAmount,
        notes: `Venta efectivo ${publicReference} (Total ${totalAmount} - Com. ${commissionAmount})`,
        createdById: seller.id,
      });
    }

    await recordAuditLog(
      {
        actorId: seller.id,
        action: isCash ? 'SELLER_CASH_ORDER_CONFIRMED' : 'SELLER_SINPE_QR_ORDER_CREATED',
        entityType: 'Order',
        entityId: order.id,
        metadata: {
          publicReference,
          campaignId: campaign.id,
          paymentMethod: input.paymentMethod,
          totalAmount,
          commissionRateBps,
          commissionAmount,
          netPlatformAmount,
          numbersCount: numbers.length,
        },
      },
      tx,
    );

    return {
      order,
      payment,
      customer,
      campaign,
      combo,
      numbers,
    };
  });

  const trackingUrl = buildTrackingUrl(txResult.order.publicReference, accessToken);

  if (txResult.order.status === 'CONFIRMED' && txResult.customer.email) {
    const fullOrder = await prisma.order.findUnique({
      where: { id: txResult.order.id },
      include: {
        customer: true,
        campaign: true,
        items: true,
        participations: {
          where: { status: 'CONFIRMED' },
          orderBy: { number: 'asc' },
        },
      },
    });
    if (fullOrder) {
      await sendRichOrderEmail({
        order: fullOrder,
        type: 'PAYMENT_CONFIRMED',
        eventDate: txResult.order.confirmedAt ?? new Date(),
      }).catch(() => undefined);
    }
  }

  await refreshCampaignFinancialSnapshot(txResult.campaign.id);

  return {
    orderId: txResult.order.id,
    publicReference: txResult.order.publicReference,
    accessToken,
    trackingUrl,
    status: txResult.order.status,
    paymentId: txResult.payment.id,
    paymentMethod: input.paymentMethod,
    totalAmount: txResult.order.totalAmount,
    commissionRateBps: txResult.order.commissionRateBps,
    commissionAmount: txResult.order.commissionAmount,
    netPlatformAmount: txResult.order.netPlatformAmount,
    expiresAt: txResult.order.expiresAt,
    numbers: txResult.numbers,
    campaignTitle: txResult.campaign.title,
    comboName: txResult.combo.name,
    customer: {
      fullName: txResult.customer.fullName,
      phone: txResult.customer.phone,
    },
    sinpeInstructions:
      input.paymentMethod === 'SINPE_MOVIL'
        ? {
            receiverPhone: sinpeSettings.sinpePhone,
            receiverHolder: sinpeSettings.sinpeHolderName,
            receiverBank: sinpeSettings.sinpeBankName,
            instructions: sinpeSettings.sinpeInstructions,
            detailNotice: sinpeSettings.sinpeDetailNotice,
          }
        : null,
  };
}

export async function uploadSellerOrderProof(params: {
  publicReference: string;
  actorId: string;
  actorRole: string;
  file: {
    buffer: Buffer;
    mimetype: string;
    originalname: string;
    size: number;
  };
}) {
  const order = await prisma.order.findUnique({
    where: { publicReference: params.publicReference },
    include: {
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  if (!order) {
    throw new NotFoundError('Orden no encontrada');
  }

  if (params.actorRole === 'SELLER' && order.sellerId !== params.actorId) {
    throw new ForbiddenError('Solo podés adjuntar comprobantes de tus propias ventas');
  }

  const payment = order.payments[0];
  if (!payment || payment.method !== 'SINPE_MOVIL') {
    throw new ConflictError('Esta orden no corresponde a un pago SINPE Móvil');
  }

  if (order.status !== 'PENDING_PAYMENT' && order.status !== 'UNDER_REVIEW') {
    throw new ConflictError(`No se puede subir comprobante en estado ${order.status}`);
  }

  if (order.status === 'PENDING_PAYMENT' && order.expiresAt <= new Date()) {
    throw new ConflictError('La ventana de pago expiró. Generá una nueva venta.');
  }

  const storageKey = r2KeyBuilders.paymentProof(payment.id, params.file.originalname);
  await uploadObject({
    key: storageKey,
    body: params.file.buffer,
    contentType: params.file.mimetype,
  });

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.paymentProof.create({
        data: {
          paymentId: payment.id,
          storageKey,
          mimeType: params.file.mimetype,
          fileSize: params.file.size,
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'UNDER_REVIEW' },
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: 'UNDER_REVIEW' },
      });

      await tx.participation.updateMany({
        where: {
          orderId: order.id,
          status: 'RESERVED',
        },
        data: {
          reservedUntil: null,
        },
      });

      await recordAuditLog(
        {
          actorId: params.actorId,
          action: 'SELLER_SINPE_PROOF_UPLOADED',
          entityType: 'Order',
          entityId: order.id,
          metadata: {
            publicReference: order.publicReference,
            paymentId: payment.id,
          },
        },
        tx,
      );

      return updatedOrder;
    });

    return {
      orderId: updated.id,
      publicReference: updated.publicReference,
      status: updated.status,
    };
  } catch (error) {
    await deleteObject(storageKey).catch(() => undefined);
    throw error;
  }
}

function parseCrDateBoundary(raw: string | undefined, boundary: 'start' | 'end'): Date | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T${boundary === 'start' ? '00:00:00.000' : '23:59:59.999'}-06:00`)
    : new Date(trimmed);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const VALID_SELLER_ORDER_STATUSES = new Set([
  'CONFIRMED',
  'UNDER_REVIEW',
  'PENDING_PAYMENT',
  'CANCELLED',
]);
const VALID_PAYMENT_METHODS = new Set(['CASH', 'SINPE_MOVIL']);
const VALID_MOVEMENT_TYPES = new Set<SellerMovementType>([
  'OPENING_FUND',
  'FUND_RETURN',
  'CASH_SALE',
  'SINPE_COMMISSION',
  'COLLECTION',
  'PAYOUT',
  'ORDER_REVERSAL',
  'ADJUSTMENT',
]);

export async function getSellerOrderStatus(params: {
  publicReference: string;
  actorId: string;
  actorRole: AdminRole;
}) {
  const order = await prisma.order.findFirst({
    where: {
      publicReference: params.publicReference,
      ...(params.actorRole === AdminRole.SELLER ? { sellerId: params.actorId } : {}),
    },
    select: {
      publicReference: true,
      status: true,
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          status: true,
          _count: { select: { proofs: true } },
        },
      },
    },
  });

  if (!order) {
    throw new NotFoundError('Pedido no encontrado');
  }

  const latestPayment = order.payments[0];
  return {
    publicReference: order.publicReference,
    status: order.status,
    paymentStatus: latestPayment?.status ?? 'PENDING',
    hasProof: (latestPayment?._count.proofs ?? 0) > 0,
  };
}

export async function cancelSellerOrder(params: {
  publicReference: string;
  actorId: string;
  actorRole: AdminRole;
  reason?: string;
}) {
  const order = await prisma.order.findFirst({
    where: {
      publicReference: params.publicReference,
      ...(params.actorRole === AdminRole.SELLER ? { sellerId: params.actorId } : {}),
    },
    select: {
      id: true,
      status: true,
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { _count: { select: { proofs: true } } },
      },
    },
  });

  if (!order) {
    throw new NotFoundError('Pedido no encontrado');
  }

  if (order.status !== 'PENDING_PAYMENT') {
    throw new ConflictError('Solo se pueden cancelar pedidos pendientes de pago');
  }

  if ((order.payments[0]?._count.proofs ?? 0) > 0) {
    throw new ConflictError('Este pedido ya tiene un comprobante adjunto en revisión');
  }

  return cancelOrderTransactional({
    orderId: order.id,
    actorId: params.actorId,
    reason: params.reason ?? 'Cancelado por vendedor antes del pago',
    auditAction: 'SELLER_ORDER_CANCELLED',
  });
}

export async function listSellerOrders(
  sellerId: string,
  options: {
    limit?: number;
    cursor?: string;
    q?: string;
    status?: string;
    paymentMethod?: string;
    campaignId?: string;
    from?: string;
    to?: string;
  } = {},
) {
  const limit = options.limit ?? 20;
  const fromDate = parseCrDateBoundary(options.from, 'start');
  const toDate = parseCrDateBoundary(options.to, 'end');

  const where: Prisma.OrderWhereInput = {
    sellerId,
    channel: 'SELLER',
    ...(options.status && VALID_SELLER_ORDER_STATUSES.has(options.status)
      ? { status: options.status as Prisma.EnumOrderStatusFilter['equals'] }
      : {}),
    ...(options.campaignId ? { campaignId: options.campaignId } : {}),
    ...(options.paymentMethod && VALID_PAYMENT_METHODS.has(options.paymentMethod)
      ? { payments: { some: { method: options.paymentMethod as 'CASH' | 'SINPE_MOVIL' } } }
      : {}),
    ...(fromDate || toDate
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(options.q
      ? {
          OR: [
            { publicReference: { contains: options.q, mode: 'insensitive' } },
            { customer: { fullName: { contains: options.q, mode: 'insensitive' } } },
            { customer: { phone: { contains: options.q } } },
          ],
        }
      : {}),
  };

  const [rows, summaryAgg, campaignRows] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      include: {
        customer: { select: { fullName: true, phone: true, email: true } },
        campaign: { select: { id: true, title: true, slug: true, status: true } },
        items: { select: { comboNameSnapshot: true, quantity: true, fichaQuantitySnapshot: true } },
        participations: {
          where: { status: { in: ['RESERVED', 'CONFIRMED'] } },
          orderBy: { number: 'asc' },
          select: { number: true, status: true },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, method: true, status: true, amount: true },
        },
      },
    }),
    prisma.order.aggregate({
      where,
      _count: { id: true },
      _sum: { totalAmount: true, commissionAmount: true },
    }),
    prisma.order.findMany({
      where: { sellerId, channel: 'SELLER' },
      distinct: ['campaignId'],
      select: {
        campaign: { select: { id: true, title: true } },
      },
    }),
  ]);

  const page = sliceCursorPage(rows, limit);
  return {
    orders: page.items,
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
    summary: {
      ordersCount: summaryAgg._count.id ?? 0,
      totalAmount: summaryAgg._sum.totalAmount ?? 0,
      totalCommission: summaryAgg._sum.commissionAmount ?? 0,
    },
    campaigns: campaignRows.map((c) => c.campaign),
  };
}

export async function getSellerAccountSummary(
  sellerId: string,
  options: {
    limit?: number;
    cursor?: string;
    type?: string;
    from?: string;
    to?: string;
  } = {},
) {
  const limit = options.limit ?? 20;
  const seller = await prisma.adminUser.findUnique({
    where: { id: sellerId },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      defaultCommissionBps: true,
      cashFundAmount: true,
    },
  });

  if (!seller) {
    throw new NotFoundError('Vendedor no encontrado');
  }

  const fromDate = parseCrDateBoundary(options.from, 'start');
  const toDate = parseCrDateBoundary(options.to, 'end');

  const movementWhere: Prisma.SellerAccountMovementWhereInput = {
    sellerId,
    ...(options.type && VALID_MOVEMENT_TYPES.has(options.type as SellerMovementType)
      ? { type: options.type as SellerMovementType }
      : {}),
    ...(fromDate || toDate
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
  };

  const [
    latestMovement,
    movementRows,
    confirmedOrdersAgg,
    confirmedCashAgg,
    settlementGroups,
  ] = await Promise.all([
    prisma.sellerAccountMovement.findFirst({
      where: { sellerId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { balanceAfter: true },
    }),
    prisma.sellerAccountMovement.findMany({
      where: movementWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      include: {
        order: {
          select: {
            publicReference: true,
            totalAmount: true,
            commissionAmount: true,
            campaign: { select: { title: true } },
            payments: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { method: true },
            },
          },
        },
        createdBy: { select: { name: true } },
        reversalMovement: { select: { id: true } },
      },
    }),
    prisma.order.groupBy({
      by: ['status'],
      where: { sellerId, channel: 'SELLER', status: 'CONFIRMED' },
      _sum: {
        totalAmount: true,
        commissionAmount: true,
        netPlatformAmount: true,
      },
      _count: { id: true },
    }),
    prisma.order.aggregate({
      where: {
        sellerId,
        channel: 'SELLER',
        status: 'CONFIRMED',
        payments: { some: { method: 'CASH' } },
      },
      _sum: { totalAmount: true },
    }),
    prisma.sellerAccountMovement.groupBy({
      by: ['type'],
      where: {
        sellerId,
        type: { in: ['COLLECTION', 'PAYOUT'] },
        reversalMovement: { is: null },
      },
      _sum: { amount: true },
    }),
  ]);

  const page = sliceCursorPage(movementRows, limit);
  const currentBalance = latestMovement?.balanceAfter ?? 0;
  const confirmedSummary = confirmedOrdersAgg[0];
  const confirmedSalesTotal = confirmedSummary?._sum.totalAmount ?? 0;
  const confirmedCashTotal = confirmedCashAgg._sum.totalAmount ?? 0;
  const confirmedSinpeTotal = Math.max(0, confirmedSalesTotal - confirmedCashTotal);

  let totalCollections = 0;
  let totalPayouts = 0;
  for (const row of settlementGroups) {
    if (row.type === 'COLLECTION') totalCollections = Math.abs(row._sum.amount ?? 0);
    if (row.type === 'PAYOUT') totalPayouts = Math.abs(row._sum.amount ?? 0);
  }

  return {
    seller,
    currentBalance,
    operationalBalance: currentBalance - seller.cashFundAmount,
    confirmedSalesCount: confirmedSummary?._count.id ?? 0,
    confirmedSalesTotal,
    confirmedCashTotal,
    confirmedSinpeTotal,
    confirmedCommissionTotal: confirmedSummary?._sum.commissionAmount ?? 0,
    totalCollections,
    totalPayouts,
    movements: page.items.map((m) => ({
      ...m,
      isReversed: Boolean(m.reversalMovement),
    })),
    nextCursor: page.nextCursor,
    hasMore: page.hasMore,
  };
}

export async function createManualSellerMovement(params: {
  sellerId: string;
  actorId: string;
  input: CreateSellerMovementInput;
}) {
  const seller = await prisma.adminUser.findUnique({
    where: { id: params.sellerId },
    select: { id: true, name: true, cashFundAmount: true },
  });
  if (!seller) {
    throw new NotFoundError('Vendedor no encontrado');
  }

  let signedAmount: number;
  switch (params.input.type) {
    case 'OPENING_FUND':
    case 'PAYOUT':
      signedAmount = Math.abs(params.input.amount);
      break;
    case 'FUND_RETURN':
    case 'COLLECTION':
      signedAmount = -Math.abs(params.input.amount);
      break;
    case 'ADJUSTMENT':
      signedAmount = params.input.amount;
      break;
  }

  return prisma.$transaction(async (tx) => {
    const movement = await appendSellerMovement(tx, {
      sellerId: params.sellerId,
      campaignId: params.input.campaignId ?? null,
      type: params.input.type,
      amount: signedAmount,
      notes: params.input.notes ?? null,
      createdById: params.actorId,
    });

    await recordAuditLog(
      {
        actorId: params.actorId,
        action: `SELLER_MOVEMENT_${params.input.type}`,
        entityType: 'SellerAccountMovement',
        entityId: movement.id,
        metadata: {
          sellerId: params.sellerId,
          sellerName: seller.name,
          amount: signedAmount,
          balanceAfter: movement.balanceAfter,
          notes: params.input.notes ?? null,
        },
      },
      tx,
    );

    return movement;
  }).then(async (movement) => {
    await refreshCampaignFinancialSnapshot(movement.campaignId);
    return movement;
  });
}

const REVERSIBLE_MANUAL_MOVEMENT_TYPES = new Set<SellerMovementType>([
  'COLLECTION',
  'PAYOUT',
  'OPENING_FUND',
  'FUND_RETURN',
  'ADJUSTMENT',
]);

export async function reverseManualSellerMovement(params: {
  sellerId: string;
  movementId: string;
  actorId: string;
  reason?: string;
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AdminUser" WHERE id = ${params.sellerId} FOR UPDATE`;

    const movement = await tx.sellerAccountMovement.findFirst({
      where: { id: params.movementId, sellerId: params.sellerId },
      include: { reversalMovement: { select: { id: true } } },
    });
    if (!movement) {
      throw new NotFoundError('Movimiento no encontrado');
    }

    if (!REVERSIBLE_MANUAL_MOVEMENT_TYPES.has(movement.type)) {
      throw new ConflictError(
        'Solo se pueden reversar movimientos manuales; las ventas se reversan anulando la orden.',
      );
    }

    if (movement.reversedMovementId || movement.notes?.includes('[REF:')) {
      throw new ConflictError('No se puede reversar un movimiento que ya es un reverso');
    }

    const alreadyReversed =
      movement.reversalMovement ??
      (await tx.sellerAccountMovement.findFirst({
        where: {
          sellerId: params.sellerId,
          OR: [
            { reversedMovementId: movement.id },
            { notes: { contains: `[REF:${movement.id}]` } },
          ],
        },
        select: { id: true },
      }));
    if (alreadyReversed) {
      throw new ConflictError('Este movimiento ya fue reversado anteriormente');
    }

    const compensatingAmount = -movement.amount;
    const reasonText = params.reason?.trim() ? `: ${params.reason.trim()}` : '';
    const reversal = await appendSellerMovement(tx, {
      sellerId: params.sellerId,
      campaignId: movement.campaignId,
      type: 'ADJUSTMENT',
      amount: compensatingAmount,
      reversedMovementId: movement.id,
      notes: `Reverso (${movement.type})${reasonText} [REF:${movement.id}]`,
      createdById: params.actorId,
    });

    if (movement.type === 'OPENING_FUND') {
      const seller = await tx.adminUser.findUnique({
        where: { id: params.sellerId },
        select: { cashFundAmount: true },
      });
      const nextFund = Math.max(0, (seller?.cashFundAmount ?? 0) - Math.abs(movement.amount));
      await tx.adminUser.update({
        where: { id: params.sellerId },
        data: { cashFundAmount: nextFund },
      });
    } else if (movement.type === 'FUND_RETURN') {
      await tx.adminUser.update({
        where: { id: params.sellerId },
        data: { cashFundAmount: { increment: Math.abs(movement.amount) } },
      });
    }

    await recordAuditLog(
      {
        actorId: params.actorId,
        action: 'SELLER_MOVEMENT_REVERSED',
        entityType: 'SellerAccountMovement',
        entityId: movement.id,
        metadata: {
          sellerId: params.sellerId,
          originalType: movement.type,
          originalAmount: movement.amount,
          reversalMovementId: reversal.id,
          balanceAfter: reversal.balanceAfter,
          reason: params.reason ?? null,
        },
      },
      tx,
    );

    return reversal;
  }).then(async (reversal) => {
    await refreshCampaignFinancialSnapshot(reversal.campaignId);
    return reversal;
  });
}

export async function listCommissionMatrix() {
  const [sellers, campaigns, overrides] = await Promise.all([
    prisma.adminUser.findMany({
      where: { role: 'SELLER' },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        isActive: true,
        defaultCommissionBps: true,
        cashFundAmount: true,
      },
    }),
    prisma.campaign.findMany({
      where: { status: { in: ['DRAFT', 'ACTIVE', 'PAUSED', 'CLOSED'] } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, slug: true, status: true },
    }),
    prisma.sellerCampaignCommission.findMany({
      include: {
        seller: { select: { id: true, name: true } },
        campaign: { select: { id: true, title: true, status: true } },
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  return { sellers, campaigns, overrides };
}

export async function upsertCampaignCommission(params: {
  sellerId: string;
  campaignId: string;
  commissionBps: number;
  actorId: string;
}) {
  const [seller, campaign] = await Promise.all([
    prisma.adminUser.findUnique({ where: { id: params.sellerId }, select: { id: true, name: true } }),
    prisma.campaign.findUnique({ where: { id: params.campaignId }, select: { id: true, title: true } }),
  ]);
  if (!seller) throw new NotFoundError('Vendedor no encontrado');
  if (!campaign) throw new NotFoundError('Campaña no encontrada');

  const record = await prisma.sellerCampaignCommission.upsert({
    where: {
      sellerId_campaignId: {
        sellerId: params.sellerId,
        campaignId: params.campaignId,
      },
    },
    update: { commissionBps: params.commissionBps },
    create: {
      sellerId: params.sellerId,
      campaignId: params.campaignId,
      commissionBps: params.commissionBps,
    },
  });

  await recordAuditLog({
    actorId: params.actorId,
    action: 'SELLER_CAMPAIGN_COMMISSION_UPSERTED',
    entityType: 'SellerCampaignCommission',
    entityId: record.id,
    metadata: {
      sellerId: params.sellerId,
      campaignId: params.campaignId,
      commissionBps: params.commissionBps,
    },
  });

  return record;
}

export async function deleteCampaignCommission(params: {
  sellerId: string;
  campaignId: string;
  actorId: string;
}) {
  const existing = await prisma.sellerCampaignCommission.findUnique({
    where: {
      sellerId_campaignId: {
        sellerId: params.sellerId,
        campaignId: params.campaignId,
      },
    },
  });
  if (!existing) throw new NotFoundError('Regla de comisión no encontrada');

  await prisma.sellerCampaignCommission.delete({ where: { id: existing.id } });

  await recordAuditLog({
    actorId: params.actorId,
    action: 'SELLER_CAMPAIGN_COMMISSION_DELETED',
    entityType: 'SellerCampaignCommission',
    entityId: existing.id,
    metadata: {
      sellerId: params.sellerId,
      campaignId: params.campaignId,
    },
  });
}

export async function getSellersReport(query: SellerReportQuery) {
  const dateFilter: Prisma.DateTimeFilter = {};
  if (query.from) {
    const parsedFrom = new Date(`${query.from}T00:00:00.000-06:00`);
    if (!Number.isNaN(parsedFrom.getTime())) dateFilter.gte = parsedFrom;
  }
  if (query.to) {
    const parsedTo = new Date(`${query.to}T23:59:59.999-06:00`);
    if (!Number.isNaN(parsedTo.getTime())) dateFilter.lte = parsedTo;
  }

  const hasDateFilter = Object.keys(dateFilter).length > 0;

  const sellers = await prisma.adminUser.findMany({
    where: {
      ...(query.sellerId ? { id: query.sellerId } : { role: 'SELLER' }),
    },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      defaultCommissionBps: true,
      cashFundAmount: true,
      accountMovements: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 1,
        select: { balanceAfter: true },
      },
    },
  });

  const sellerIds = sellers.map((s) => s.id);
  if (sellerIds.length === 0) {
    return { rows: [], totals: { grossSales: 0, cashSales: 0, sinpeSales: 0, commissionEarned: 0, netPlatform: 0, totalBalance: 0, totalCashFund: 0, totalFichas: 0, totalOrders: 0 } };
  }

  const orders = await prisma.order.findMany({
    where: {
      sellerId: { in: sellerIds },
      channel: 'SELLER',
      ...(query.campaignId ? { campaignId: query.campaignId } : {}),
      ...(hasDateFilter ? { createdAt: dateFilter } : {}),
    },
    select: {
      id: true,
      sellerId: true,
      status: true,
      totalAmount: true,
      commissionAmount: true,
      netPlatformAmount: true,
      payments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { method: true },
      },
      _count: {
        select: {
          participations: { where: { status: 'CONFIRMED' } },
        },
      },
    },
  });

  const movementAgg = await prisma.sellerAccountMovement.findMany({
    where: {
      sellerId: { in: sellerIds },
      type: { in: ['COLLECTION', 'PAYOUT'] },
      reversalMovement: { is: null },
      ...(hasDateFilter ? { createdAt: dateFilter } : {}),
    },
    select: {
      sellerId: true,
      type: true,
      amount: true,
    },
  });

  const rows = sellers.map((seller) => {
    const sellerOrders = orders.filter((o) => o.sellerId === seller.id);
    const confirmed = sellerOrders.filter((o) => o.status === 'CONFIRMED');
    const pendingSinpe = sellerOrders.filter(
      (o) => o.status === 'PENDING_PAYMENT' || o.status === 'UNDER_REVIEW',
    );

    let cashSales = 0;
    let sinpeSales = 0;
    let commissionEarned = 0;
    let netPlatform = 0;
    let fichasSold = 0;

    for (const o of confirmed) {
      const method = o.payments[0]?.method;
      if (method === 'CASH') {
        cashSales += o.totalAmount;
      } else {
        sinpeSales += o.totalAmount;
      }
      commissionEarned += o.commissionAmount;
      netPlatform += o.netPlatformAmount;
      fichasSold += o._count.participations;
    }

    const sellerMovs = movementAgg.filter((m) => m.sellerId === seller.id);
    const collections = sellerMovs
      .filter((m) => m.type === 'COLLECTION')
      .reduce((acc, m) => acc + Math.abs(m.amount), 0);
    const payouts = sellerMovs
      .filter((m) => m.type === 'PAYOUT')
      .reduce((acc, m) => acc + Math.abs(m.amount), 0);

    const currentBalance = seller.accountMovements[0]?.balanceAfter ?? 0;

    return {
      sellerId: seller.id,
      name: seller.name,
      username: seller.username,
      email: seller.email,
      isActive: seller.isActive,
      defaultCommissionBps: seller.defaultCommissionBps,
      cashFundAmount: seller.cashFundAmount,
      currentBalance,
      confirmedOrdersCount: confirmed.length,
      pendingSinpeCount: pendingSinpe.length,
      fichasSold,
      cashSales,
      sinpeSales,
      grossSales: cashSales + sinpeSales,
      commissionEarned,
      netPlatform,
      collections,
      payouts,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      grossSales: acc.grossSales + r.grossSales,
      cashSales: acc.cashSales + r.cashSales,
      sinpeSales: acc.sinpeSales + r.sinpeSales,
      commissionEarned: acc.commissionEarned + r.commissionEarned,
      netPlatform: acc.netPlatform + r.netPlatform,
      totalBalance: acc.totalBalance + r.currentBalance,
      totalCashFund: acc.totalCashFund + r.cashFundAmount,
      totalFichas: acc.totalFichas + r.fichasSold,
      totalOrders: acc.totalOrders + r.confirmedOrdersCount,
    }),
    {
      grossSales: 0,
      cashSales: 0,
      sinpeSales: 0,
      commissionEarned: 0,
      netPlatform: 0,
      totalBalance: 0,
      totalCashFund: 0,
      totalFichas: 0,
      totalOrders: 0,
    },
  );

  return { rows, totals };
}
