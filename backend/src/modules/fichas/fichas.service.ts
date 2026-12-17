import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors.js';
import { prisma } from '../../core/prisma.js';

export function getCampaignNumberDigits(totalFichas: number): number {
  const safeTotal = Math.max(10, Math.min(100000, Math.trunc(totalFichas)));
  return Math.min(5, Math.max(2, String(safeTotal - 1).length));
}

export function formatCampaignNumber(n: number, digits: number): string {
  return String(n).padStart(digits, '0');
}

export function formatFiveDigitNumber(n: number): string {
  return formatCampaignNumber(n, 5);
}

export async function releaseExpiredReservations(
  campaignId?: string,
  tx?: Prisma.TransactionClient,
): Promise<{ releasedSessions: number; releasedOrders: number }> {
  const client = tx ?? prisma;
  const now = new Date();

  const expiredSessions = await client.reservationSession.findMany({
    where: {
      ...(campaignId ? { campaignId } : {}),
      status: 'ACTIVE',
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  if (expiredSessions.length > 0) {
    const sessionIds = expiredSessions.map((s) => s.id);
    await client.participation.updateMany({
      where: {
        reservationSessionId: { in: sessionIds },
        status: 'RESERVED',
      },
      data: {
        status: 'RELEASED',
        reservedUntil: null,
      },
    });
    await client.reservationSession.updateMany({
      where: { id: { in: sessionIds } },
      data: { status: 'EXPIRED' },
    });
  }

  // Only PENDING_PAYMENT orders expire automatically.
  // UNDER_REVIEW orders (with submitted proof) NEVER expire automatically.
  const expiredOrders = await client.order.findMany({
    where: {
      ...(campaignId ? { campaignId } : {}),
      status: 'PENDING_PAYMENT',
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  if (expiredOrders.length > 0) {
    const orderIds = expiredOrders.map((o) => o.id);
    await client.participation.updateMany({
      where: {
        orderId: { in: orderIds },
        status: 'RESERVED',
      },
      data: {
        status: 'RELEASED',
        reservedUntil: null,
      },
    });
    await client.order.updateMany({
      where: { id: { in: orderIds } },
      data: { status: 'EXPIRED' },
    });
    await client.payment.updateMany({
      where: {
        orderId: { in: orderIds },
        status: 'PENDING',
      },
      data: {
        status: 'REJECTED',
        rejectionReason: 'Tiempo de pago expirado',
      },
    });
  }

  return {
    releasedSessions: expiredSessions.length,
    releasedOrders: expiredOrders.length,
  };
}

export async function allocateRandomNumbers(params: {
  tx: Prisma.TransactionClient;
  campaignId: string;
  totalFichas: number;
  quantity: number;
  reservationSessionId?: string;
  orderId?: string;
  status?: 'RESERVED' | 'CONFIRMED';
  reservedUntil?: Date | null;
  confirmedAt?: Date | null;
  excludeNumbers?: Set<string>;
}): Promise<string[]> {
  const {
    tx,
    campaignId,
    totalFichas,
    quantity,
    reservationSessionId,
    orderId,
    status = 'RESERVED',
    reservedUntil = null,
    confirmedAt = null,
    excludeNumbers,
  } = params;

  const activeCount = await tx.participation.count({
    where: {
      campaignId,
      status: { in: ['RESERVED', 'CONFIRMED'] },
    },
  });

  if (activeCount + quantity > totalFichas) {
    throw new ConflictError('No hay suficientes fichas disponibles en esta campaña');
  }

  const activeRows = await tx.participation.findMany({
    where: {
      campaignId,
      status: { in: ['RESERVED', 'CONFIRMED'] },
    },
    select: { number: true },
  });

  const taken = new Set<string>(activeRows.map((r) => r.number));
  const assigned: string[] = [];
  const maxPool = Math.min(100000, Math.max(10, totalFichas));
  const digits = getCampaignNumberDigits(totalFichas);

  for (let attempt = 0; attempt < 5 && assigned.length < quantity; attempt++) {
    const needed = quantity - assigned.length;
    const candidates = new Set<string>();
    const maxDraws = Math.max(needed * 10, 500);

    for (let draw = 0; draw < maxDraws && candidates.size < needed; draw++) {
      const candidate = formatCampaignNumber(crypto.randomInt(0, maxPool), digits);
      if (taken.has(candidate)) continue;
      if (attempt === 0 && excludeNumbers?.has(candidate) && maxPool - taken.size > quantity) {
        continue;
      }
      candidates.add(candidate);
      taken.add(candidate);
    }

    if (candidates.size === 0) {
      continue;
    }

    const candidateArray = Array.from(candidates);
    const result = await tx.participation.createMany({
      data: candidateArray.map((number) => ({
        campaignId,
        reservationSessionId,
        orderId,
        number,
        status,
        reservedUntil,
        confirmedAt,
      })),
      skipDuplicates: true,
    });

    if (result.count === candidateArray.length) {
      assigned.push(...candidateArray);
    } else {
      // Partial collision with concurrent writer: query exact numbers inserted for this session/order
      const persisted = await tx.participation.findMany({
        where: {
          ...(reservationSessionId ? { reservationSessionId } : {}),
          ...(orderId ? { orderId } : {}),
          status,
        },
        select: { number: true },
      });
      assigned.length = 0;
      for (const row of persisted) {
        assigned.push(row.number);
      }
    }
  }

  if (assigned.length < quantity) {
    throw new ConflictError('No se pudieron asignar todos las fichas por alta concurrencia. Intentá de nuevo.');
  }

  return assigned.slice(0, quantity).sort();
}

export function normalizeManualNumbersInput(params: {
  totalFichas: number;
  rawNumbers: string[];
}): { digits: number; maxPool: number; normalized: string[] } {
  const digits = getCampaignNumberDigits(params.totalFichas);
  const maxPool = Math.min(100000, Math.max(10, params.totalFichas));
  const maxNumberLabel = String(Math.max(0, maxPool - 1)).padStart(digits, '0');
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of params.rawNumbers) {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      throw new ValidationError(
        `El número "${raw}" no es válido. Ingresá solo dígitos (${'0'.repeat(digits)} - ${maxNumberLabel})`,
      );
    }
    const numValue = Number.parseInt(trimmed, 10);
    if (!Number.isInteger(numValue) || numValue < 0 || numValue >= maxPool) {
      throw new ValidationError(
        `El número "${raw}" está fuera del rango permitido (${'0'.repeat(digits)} - ${maxNumberLabel})`,
      );
    }
    const padded = formatCampaignNumber(numValue, digits);
    if (seen.has(padded)) {
      throw new ValidationError(`No podés repetir números en la misma selección (${padded})`);
    }
    seen.add(padded);
    normalized.push(padded);
  }

  return { digits, maxPool, normalized };
}

export async function allocateManualNumbers(params: {
  tx: Prisma.TransactionClient;
  campaignId: string;
  totalFichas: number;
  expectedQuantity: number;
  selectedNumbers: string[];
  fillRemainingRandom?: boolean;
  reservationSessionId?: string;
  orderId?: string;
  status?: 'RESERVED' | 'CONFIRMED';
  reservedUntil?: Date | null;
  confirmedAt?: Date | null;
}): Promise<string[]> {
  const {
    tx,
    campaignId,
    totalFichas,
    expectedQuantity,
    selectedNumbers,
    fillRemainingRandom = false,
    reservationSessionId,
    orderId,
    status = 'RESERVED',
    reservedUntil = null,
    confirmedAt = null,
  } = params;

  if (!fillRemainingRandom && selectedNumbers.length !== expectedQuantity) {
    throw new ValidationError(
      `Debés indicar exactamente ${expectedQuantity} número(s) para esta selección`,
    );
  }
  if (selectedNumbers.length > expectedQuantity) {
    throw new ValidationError(
      `Solo podés seleccionar hasta ${expectedQuantity} número(s)`,
    );
  }

  const { normalized } = normalizeManualNumbersInput({
    totalFichas,
    rawNumbers: selectedNumbers,
  });

  if (normalized.length > 0) {
    const occupied = await tx.participation.findMany({
      where: {
        campaignId,
        number: { in: normalized },
        status: { in: ['RESERVED', 'CONFIRMED'] },
      },
      select: { number: true },
    });

    if (occupied.length > 0) {
      const takenNumbers = occupied.map((o) => o.number).sort();
      throw new ConflictError(
        `Los siguientes números ya no están disponibles: ${takenNumbers.join(', ')}. Elegí otros o completá al azar.`,
        { takenNumbers },
      );
    }

    const insertResult = await tx.participation.createMany({
      data: normalized.map((number) => ({
        campaignId,
        reservationSessionId,
        orderId,
        number,
        status,
        reservedUntil,
        confirmedAt,
      })),
      skipDuplicates: true,
    });

    if (insertResult.count !== normalized.length) {
      const stillTaken = await tx.participation.findMany({
        where: {
          campaignId,
          number: { in: normalized },
          status: { in: ['RESERVED', 'CONFIRMED'] },
          ...(reservationSessionId ? { reservationSessionId: { not: reservationSessionId } } : {}),
          ...(orderId ? { orderId: { not: orderId } } : {}),
        },
        select: { number: true },
      });
      const takenNumbers = stillTaken.map((o) => o.number).sort();
      throw new ConflictError(
        `Algunos números acaban de ser reservados por otra persona: ${takenNumbers.join(', ')}`,
        { takenNumbers },
      );
    }
  }

  const remaining = expectedQuantity - normalized.length;
  if (remaining > 0) {
    const randomAssigned = await allocateRandomNumbers({
      tx,
      campaignId,
      totalFichas,
      quantity: remaining,
      reservationSessionId,
      orderId,
      status,
      reservedUntil,
      confirmedAt,
      excludeNumbers: new Set(normalized),
    });
    return [...normalized, ...randomAssigned].sort();
  }

  return [...normalized].sort();
}

export async function searchAvailableBySuffix(params: {
  campaignId: string;
  suffix: string;
  limit?: number;
}): Promise<{ digits: number; suffix: string; available: string[] }> {
  const cleanSuffix = params.suffix.trim();
  if (!/^\d{2}$/.test(cleanSuffix)) {
    throw new ValidationError('Ingresá exactamente 2 dígitos para buscar por terminación (00 - 99)');
  }

  await releaseExpiredReservations(params.campaignId);

  const campaign = await prisma.campaign.findUnique({
    where: { id: params.campaignId },
    select: { id: true, status: true, totalFichas: true, allowManualSelection: true },
  });
  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }

  const digits = getCampaignNumberDigits(campaign.totalFichas);
  const maxPool = Math.min(100000, Math.max(10, campaign.totalFichas));
  const limit = Math.min(20, Math.max(1, params.limit ?? 12));
  const suffixNum = Number.parseInt(cleanSuffix, 10);

  if (suffixNum >= maxPool) {
    return { digits, suffix: cleanSuffix, available: [] };
  }

  const candidates = new Set<string>();
  if (digits === 2) {
    candidates.add(formatCampaignNumber(suffixNum, 2));
  } else {
    const maxPrefix = Math.floor((maxPool - 1 - suffixNum) / 100);
    const totalMatches = maxPrefix + 1;
    if (totalMatches <= 60) {
      for (let prefix = 0; prefix <= maxPrefix; prefix++) {
        candidates.add(formatCampaignNumber(prefix * 100 + suffixNum, digits));
      }
    } else {
      for (let i = 0; i < 60 && candidates.size < 40; i++) {
        const prefix = crypto.randomInt(0, totalMatches);
        candidates.add(formatCampaignNumber(prefix * 100 + suffixNum, digits));
      }
    }
  }

  const candidateList = Array.from(candidates);
  const takenRows = await prisma.participation.findMany({
    where: {
      campaignId: params.campaignId,
      number: { in: candidateList },
      status: { in: ['RESERVED', 'CONFIRMED'] },
    },
    select: { number: true },
  });
  const takenSet = new Set(takenRows.map((r) => r.number));

  const available = candidateList
    .filter((n) => !takenSet.has(n))
    .slice(0, limit)
    .sort();
  return { digits, suffix: cleanSuffix, available };
}

export async function checkNumbersAvailability(params: {
  campaignId: string;
  numbers: string[];
}): Promise<{
  digits: number;
  maxPool: number;
  allAvailable: boolean;
  results: Array<{
    input: string;
    normalized: string | null;
    valid: boolean;
    available: boolean;
    reason: string | null;
    suggestions: string[];
  }>;
}> {
  await releaseExpiredReservations(params.campaignId);

  const campaign = await prisma.campaign.findUnique({
    where: { id: params.campaignId },
    select: { id: true, totalFichas: true, status: true },
  });
  if (!campaign) {
    throw new NotFoundError('Campaña no encontrada');
  }

  const digits = getCampaignNumberDigits(campaign.totalFichas);
  const maxPool = Math.min(100000, Math.max(10, campaign.totalFichas));
  const maxLabel = String(Math.max(0, maxPool - 1)).padStart(digits, '0');

  const validNormalized: string[] = [];
  const parsedItems = params.numbers.slice(0, 20).map((raw) => {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) {
      return { input: raw, normalized: null, valid: false, reason: 'Solo dígitos permitidos' };
    }
    const numValue = Number.parseInt(trimmed, 10);
    if (!Number.isInteger(numValue) || numValue < 0 || numValue >= maxPool) {
      return {
        input: raw,
        normalized: null,
        valid: false,
        reason: `Fuera de rango (${'0'.repeat(digits)} - ${maxLabel})`,
      };
    }
    const norm = formatCampaignNumber(numValue, digits);
    validNormalized.push(norm);
    return { input: raw, normalized: norm, valid: true, reason: null };
  });

  const takenRows =
    validNormalized.length > 0
      ? await prisma.participation.findMany({
          where: {
            campaignId: params.campaignId,
            number: { in: validNormalized },
            status: { in: ['RESERVED', 'CONFIRMED'] },
          },
          select: { number: true },
        })
      : [];
  const takenSet = new Set(takenRows.map((r) => r.number));

  const results = await Promise.all(
    parsedItems.map(async (item) => {
      if (!item.valid || !item.normalized) {
        return {
          ...item,
          available: false,
          suggestions: [],
        };
      }
      const isTaken = takenSet.has(item.normalized);
      if (!isTaken) {
        return {
          ...item,
          available: true,
          suggestions: [],
        };
      }
      const suffix = item.normalized.slice(-2);
      const sug = await searchAvailableBySuffix({
        campaignId: params.campaignId,
        suffix,
        limit: 5,
      }).catch(() => ({ available: [] as string[] }));
      return {
        ...item,
        available: false,
        reason: 'Número ya reservado o vendido',
        suggestions: sug.available,
      };
    }),
  );

  return {
    digits,
    maxPool,
    allAvailable: results.every((r) => r.valid && r.available),
    results,
  };
}
