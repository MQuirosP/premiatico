'use client';

import { useMutation } from '@tanstack/react-query';
import { ArrowRightLeft, Clock, RefreshCw, Sparkles, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NumberPicker } from '@/components/shared/number-picker';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import {
  addInversePackageRequest,
  cancelReservationRequest,
  createReservationRequest,
  regenerateNumbersRequest,
  type InverseOffer,
  type ReservationSessionData,
} from '@/services/checkout';
import type { CampaignCombo } from '@/types/campaign';

interface PackageFichasModalProps {
  campaignId: string;
  campaignTitle: string;
  totalFichas?: number;
  numberDigits?: number;
  allowManualSelection?: boolean;
  combo: CampaignCombo | null;
  open: boolean;
  onClose: () => void;
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PackageFichasModal({
  campaignId,
  campaignTitle,
  totalFichas = 10000,
  numberDigits = 4,
  allowManualSelection = false,
  combo,
  open,
  onClose,
}: PackageFichasModalProps) {
  const router = useRouter();
  const [session, setSession] = useState<ReservationSessionData | null>(null);
  const [selectionMode, setSelectionMode] = useState<'RANDOM' | 'MANUAL'>('RANDOM');
  const [manualNumbers, setManualNumbers] = useState<string[]>([]);
  const [selectedInverseSource, setSelectedInverseSource] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  const storageKey = combo ? `premiatico_res_${campaignId}_${combo.id}` : '';

  const saveSession = (next: ReservationSessionData) => {
    setSession(next);
    if (storageKey) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
    }
  };

  const reserveMutation = useMutation({
    mutationFn: createReservationRequest,
    onSuccess: (data) => {
      saveSession(data);
      setErrorMsg(null);
      setSelectedInverseSource(data.availableInverses[0]?.sourceNumber ?? '');
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos reservar tus fichas');
    },
  });

  const regenMutation = useMutation({
    mutationFn: regenerateNumbersRequest,
    onSuccess: (data) => {
      if (!session) return;
      const updated: ReservationSessionData = {
        ...session,
        ...data,
      };
      saveSession(updated);
      setErrorMsg(null);
      setSelectedInverseSource(data.availableInverses[0]?.sourceNumber ?? '');
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos cambiar tus números');
    },
  });

  const addInverseMutation = useMutation({
    mutationFn: addInversePackageRequest,
    onSuccess: (data) => {
      if (!session) return;
      const updated: ReservationSessionData = {
        ...session,
        ...data,
      };
      saveSession(updated);
      setErrorMsg(null);
      setSelectedInverseSource(data.availableInverses[0]?.sourceNumber ?? '');
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No pudimos agregar el número inverso');
    },
  });

  useEffect(() => {
    if (!open || !combo || !campaignId) return;

    setErrorMsg(null);
    // Limpiar reservas previas de otros combos de la misma campaña para no dejar sesiones huérfanas
    try {
      const prefix = `premiatico_res_${campaignId}_`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(prefix) && k !== storageKey) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        const rawPrev = sessionStorage.getItem(k);
        sessionStorage.removeItem(k);
        if (rawPrev) {
          try {
            const prevParsed = JSON.parse(rawPrev) as ReservationSessionData;
            if (prevParsed.sessionId && prevParsed.sessionToken) {
              void cancelReservationRequest({
                sessionId: prevParsed.sessionId,
                sessionToken: prevParsed.sessionToken,
              }).catch(() => undefined);
            }
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }

    try {
      const cached = sessionStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached) as ReservationSessionData;
        if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() > Date.now()) {
          setSession(parsed);
          setSelectedInverseSource(parsed.availableInverses?.[0]?.sourceNumber ?? '');
          return;
        }
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      // ignore
    }

    setSession(null);
    setSelectionMode('RANDOM');
    setManualNumbers([]);
    reserveMutation.mutate({ campaignId, comboId: combo.id, selectionMode: 'RANDOM' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, combo?.id, campaignId]);

  const handleSwitchMode = async (nextMode: 'RANDOM' | 'MANUAL') => {
    if (nextMode === selectionMode) return;
    setErrorMsg(null);
    if (nextMode === 'MANUAL') {
      if (session) {
        await cancelReservationRequest({
          sessionId: session.sessionId,
          sessionToken: session.sessionToken,
        }).catch(() => undefined);
        if (storageKey) {
          try {
            sessionStorage.removeItem(storageKey);
          } catch {
            // ignore
          }
        }
        setSession(null);
      }
      setSelectionMode('MANUAL');
      return;
    }

    setSelectionMode('RANDOM');
    setManualNumbers([]);
    if (!session) {
      reserveMutation.mutate({ campaignId, comboId: combo!.id, selectionMode: 'RANDOM' });
    }
  };

  useEffect(() => {
    if (!session) {
      setRemainingMs(0);
      return;
    }
    const update = () => {
      setRemainingMs(Math.max(0, new Date(session.expiresAt).getTime() - Date.now()));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !combo) return null;

  const isExpired = Boolean(session && remainingMs <= 0);
  const availableInverses: InverseOffer[] = session?.availableInverses ?? [];
  const activeOffer =
    availableInverses.find((o) => o.sourceNumber === selectedInverseSource) ??
    availableInverses[0] ??
    null;

  const addedInverseNumbers = new Set(
    (session?.inverseAdditions ?? []).map((item) => item.inverseNumber),
  );
  const inverseSourceNumbers = new Set(
    availableInverses.map((item) => item.sourceNumber),
  );

  const isBusy =
    reserveMutation.isPending || regenMutation.isPending || addInverseMutation.isPending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="package-fichas-modal-title"
    >
      <div className="relative w-full max-w-xl rounded-3xl border border-slate-200 bg-white shadow-2xl flex flex-col max-h-[88vh] overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ventana"
          className="absolute right-4 top-4 z-10 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Fixed Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 shrink-0 space-y-1 pr-12">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            Tu paquete · {campaignTitle}
          </p>
          <h2 id="package-fichas-modal-title" className="text-2xl font-extrabold text-slate-900">
            Estas son tus fichas
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>
              {session ? `${session.passQuantity}` : combo.passQuantity}{' '}
              {(session?.passQuantity ?? combo.passQuantity) === 1
                ? 'pase digital'
                : 'pases digitales'}{' '}
              · {session ? session.fichaQuantity : combo.fichaQuantity} fichas
              {session && session.packageCount > 1
                ? ` (${session.packageCount} paquetes)`
                : ''}
            </span>
            <span>·</span>
            <span className="font-extrabold text-slate-900">
              {formatCRC(session?.price ?? combo.price)}
            </span>
            {session ? (
              <span
                className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isExpired
                    ? 'bg-red-100 text-red-700'
                    : remainingMs <= 120_000
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-700'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {isExpired ? 'Expirada' : formatRemaining(remainingMs)}
              </span>
            ) : null}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 [scrollbar-width:thin]">
          {allowManualSelection && (!session || selectionMode === 'RANDOM') ? (
            <div className="inline-flex rounded-xl border bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSwitchMode('RANDOM')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  selectionMode === 'RANDOM'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Aleatorios
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSwitchMode('MANUAL')}
                className={`rounded-lg px-3 py-1.5 transition ${
                  selectionMode === 'MANUAL'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Elegir mis números
              </button>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          ) : null}

          {selectionMode === 'MANUAL' && !session ? (
            <NumberPicker
              campaignId={campaignId}
              totalFichas={totalFichas}
              digits={numberDigits}
              maxSelectable={combo.fichaQuantity}
              selectedNumbers={manualNumbers}
              onChange={setManualNumbers}
            />
          ) : reserveMutation.isPending || !session ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Escogiendo tus fichas de la suerte...
            </div>
          ) : isExpired ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center space-y-3">
              <p className="text-sm font-medium text-red-800">
                Se acabó el tiempo de tu reserva y esos números quedaron libres de nuevo.
              </p>
              <button
                type="button"
                onClick={() => reserveMutation.mutate({ campaignId, comboId: combo.id })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reservar nuevos números
              </button>
            </div>
          ) : (
            <>
              {/* Assigned numbers */}
              <div className="flex flex-wrap gap-2">
                {session.numbers.map((num) => {
                  const isAddedInverse = addedInverseNumbers.has(num);
                  const hasOffer = inverseSourceNumbers.has(num);
                  const isSelectedSource = activeOffer?.sourceNumber === num;

                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={!hasOffer}
                      onClick={() => {
                        if (hasOffer) setSelectedInverseSource(num);
                      }}
                      className={`rounded-xl border px-3 py-1.5 font-mono text-sm font-extrabold transition ${
                        isSelectedSource
                          ? 'border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-400/30'
                          : isAddedInverse
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : hasOffer
                              ? 'border-blue-300 bg-blue-50/70 text-blue-800 hover:border-amber-400'
                              : 'border-slate-200 bg-slate-50 text-slate-800 cursor-default'
                      }`}
                      title={
                        hasOffer
                          ? 'Este número tiene su inverso disponible'
                          : isAddedInverse
                            ? 'Número inverso agregado'
                            : undefined
                      }
                    >
                      {num}
                      {isAddedInverse ? (
                        <span className="ml-1.5 text-[10px] font-sans font-bold uppercase text-emerald-700">
                          Inv.
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* Inverse offer */}
              {session.enableInverseNumbers && activeOffer ? (
                <div className="rounded-2xl border border-blue-200 bg-slate-50/90 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                      <ArrowRightLeft className="h-4 w-4" />
                    </div>
                    <div className="space-y-1 text-xs sm:text-sm text-slate-700">
                      <p>
                        La ficha{' '}
                        <strong className="font-mono text-blue-700">
                          {activeOffer.sourceNumber}
                        </strong>{' '}
                        tiene su inverso{' '}
                        <strong className="font-mono text-blue-700">
                          {activeOffer.inverseNumber}
                        </strong>{' '}
                        disponible. Al agregarlo se suma otro paquete completo y el total pasa a{' '}
                        <strong className="text-slate-900">
                          {formatCRC(session.price + session.unitPrice)}
                        </strong>
                        .
                      </p>
                    </div>
                  </div>

                  {availableInverses.length > 1 ? (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Elegí a cuál número querés agregarle su inverso:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availableInverses.map((offer) => {
                          const selected = offer.sourceNumber === activeOffer.sourceNumber;
                          return (
                            <button
                              key={offer.sourceNumber}
                              type="button"
                              onClick={() => setSelectedInverseSource(offer.sourceNumber)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                selected
                                  ? 'border-blue-600 bg-blue-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'
                              }`}
                            >
                              {offer.sourceNumber} → {offer.inverseNumber}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      addInverseMutation.mutate({
                        sessionId: session.sessionId,
                        sessionToken: session.sessionToken,
                        sourceNumber: activeOffer.sourceNumber,
                      })
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition"
                  >
                    <Sparkles className="h-4 w-4" />
                    {addInverseMutation.isPending
                      ? 'Agregando inverso...'
                      : `Agregar inverso ${activeOffer.inverseNumber}`}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Fixed Footer */}
        {selectionMode === 'MANUAL' && !session ? (
          <div className="px-6 pt-3 pb-6 border-t border-slate-100 bg-slate-50/50 shrink-0">
            <button
              type="button"
              disabled={reserveMutation.isPending}
              onClick={() => {
                if (manualNumbers.length === 0) {
                  reserveMutation.mutate({
                    campaignId,
                    comboId: combo.id,
                    selectionMode: 'RANDOM',
                  });
                  return;
                }
                reserveMutation.mutate({
                  campaignId,
                  comboId: combo.id,
                  selectionMode: 'MANUAL',
                  selectedNumbers: manualNumbers,
                });
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {reserveMutation.isPending
                ? 'Reservando...'
                : manualNumbers.length === 0
                  ? 'Asignar al azar y continuar'
                  : manualNumbers.length < combo.fichaQuantity
                    ? `Reservar ${manualNumbers.length} elegidos + ${combo.fichaQuantity - manualNumbers.length} al azar`
                    : 'Reservar mis números'}
            </button>
          </div>
        ) : session && !isExpired ? (
          <div className="px-6 pt-3 pb-6 border-t border-slate-100 bg-slate-50/50 space-y-2.5 shrink-0">
            <p className="text-xs text-slate-500">
              Oportunidades para cambiar:{' '}
              <strong className="text-slate-700">
                {session.remainingChanges} de {session.maxNumberChanges}
              </strong>
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={session.remainingChanges <= 0 || isBusy}
                onClick={() =>
                  regenMutation.mutate({
                    sessionId: session.sessionId,
                    sessionToken: session.sessionToken,
                  })
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition"
              >
                <RefreshCw
                  className={`h-4 w-4 ${regenMutation.isPending ? 'animate-spin' : ''}`}
                />
                {regenMutation.isPending ? 'Generando...' : 'Seleccionar otros'}
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  onClose();
                  router.push(
                    `/checkout?campaignId=${encodeURIComponent(campaignId)}&comboId=${encodeURIComponent(combo.id)}`,
                  );
                }}
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition"
              >
                Ir al checkout ({formatCRC(session.price)})
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
