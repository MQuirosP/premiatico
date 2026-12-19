'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import { buildWhatsAppUrl, usePreferDesktopWhatsApp } from '@/lib/whatsapp';
import {
  cancelSellerOrderRequest,
  getSellerOrderStatusRequest,
  uploadSellerProofRequest,
  type SellerOrderCreated,
} from '@/services/sellers';

interface SellerSinpeQrCardProps {
  order: SellerOrderCreated;
  onReset: () => void;
}

function formatSinpePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return phone;
}

export function SellerSinpeQrCard({ order, onReset }: SellerSinpeQrCardProps) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'amount' | 'ref' | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [autoResetSeconds, setAutoResetSeconds] = useState<number | null>(null);
  const [autoResetCancelled, setAutoResetCancelled] = useState(false);
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(false);

  const cancelOrderMutation = useMutation({
    mutationFn: () => cancelSellerOrderRequest(order.publicReference),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['seller-pos-campaigns'] });
      onReset();
    },
    onError: (err) => {
      setConfirmCancelOrder(false);
      setUploadError(err instanceof ApiError ? err.message : 'No se pudo cancelar el pedido');
    },
  });

  const sinpe = order.sinpeInstructions;

  const { data: liveOrderStatus } = useQuery({
    queryKey: ['seller-order-status', order.publicReference],
    queryFn: () => getSellerOrderStatusRequest(order.publicReference),
    enabled: Boolean(sinpe),
    refetchInterval: (query) => {
      const st = query.state.data?.status;
      if (st === 'CONFIRMED' || st === 'CANCELLED') return false;
      return 4000;
    },
  });

  const currentOrderStatus = liveOrderStatus?.status ?? 'PENDING_PAYMENT';
  const hasAnyProof = Boolean(proofUploaded || liveOrderStatus?.hasProof || currentOrderStatus === 'UNDER_REVIEW');

  useEffect(() => {
    if (currentOrderStatus === 'CONFIRMED' || hasAnyProof) {
      void queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['seller-account'] });
    }
  }, [currentOrderStatus, hasAnyProof, queryClient]);

  const isCompletedState = currentOrderStatus === 'CONFIRMED' || hasAnyProof;

  useEffect(() => {
    if (!isCompletedState || autoResetCancelled) return;
    setAutoResetSeconds((prev) => (prev === null ? 8 : prev));
    const timer = window.setInterval(() => {
      setAutoResetSeconds((prev) => {
        if (prev === null) return 7;
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isCompletedState, autoResetCancelled]);

  useEffect(() => {
    if (autoResetSeconds === 0 && !autoResetCancelled) {
      onReset();
    }
  }, [autoResetSeconds, autoResetCancelled, onReset]);

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      uploadSellerProofRequest({
        publicReference: order.publicReference,
        file,
      }),
    onSuccess: () => {
      setProofUploaded(true);
      setUploadError(null);
      setSelectedFile(null);
      void queryClient.invalidateQueries({
        queryKey: ['seller-order-status', order.publicReference],
      });
    },
    onError: (err) => {
      setUploadError(err instanceof ApiError ? err.message : 'No se pudo subir el comprobante');
    },
  });

  const handleCopy = async (field: 'phone' | 'amount' | 'ref', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!sinpe) return null;

  const preferDesktopWhatsApp = usePreferDesktopWhatsApp();
  const customerDigits = order.customer.phone.replace(/\D/g, '');
  const whatsappText = `Hola ${order.customer.fullName}, aquí tenés los datos para pagar tu pase ${order.publicReference} (${order.campaignTitle}):\n• SINPE Móvil: ${formatSinpePhone(sinpe.receiverPhone)}\n• Monto exacto: ${formatCRC(order.totalAmount)}\n• Detalle/Referencia: ${order.publicReference}\n\nTambién podés ver tu pase y subir el comprobante aquí: ${order.trackingUrl}`;
  const whatsappHref = buildWhatsAppUrl(
    customerDigits ? order.customer.phone : null,
    whatsappText,
    preferDesktopWhatsApp,
  );

  return (
    <div className="w-full max-w-full min-w-0 rounded-2xl border border-blue-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 overflow-hidden dark:border-blue-900/60 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-200">
            <QrCode className="h-3.5 w-3.5" />
            Cobro SINPE Móvil con QR
          </span>
          <h2 className="mt-2 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 break-words">
            {order.campaignTitle} — {order.comboName}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 break-words">
            Cliente: <strong className="text-slate-700 dark:text-slate-200">{order.customer.fullName}</strong> (
            {order.customer.phone}) · Comisión estimada al aprobar:{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {formatCRC(order.commissionAmount)}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentOrderStatus === 'PENDING_PAYMENT' && !hasAnyProof ? (
            confirmCancelOrder ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs dark:border-red-900 dark:bg-red-950/40">
                <span className="font-semibold text-red-700 dark:text-red-300">
                  ¿Liberar fichas?
                </span>
                <button
                  type="button"
                  disabled={cancelOrderMutation.isPending}
                  onClick={() => cancelOrderMutation.mutate()}
                  className="rounded-full bg-red-600 px-2.5 py-0.5 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {cancelOrderMutation.isPending ? 'Cancelando...' : 'Sí, cancelar'}
                </button>
                <button
                  type="button"
                  disabled={cancelOrderMutation.isPending}
                  onClick={() => setConfirmCancelOrder(false)}
                  className="rounded-full px-2 py-0.5 font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmCancelOrder(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 active:scale-95 transition dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                Cancelar pedido
              </button>
            )
          ) : null}

          <button
            type="button"
            onClick={onReset}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Nueva venta
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr] items-start min-w-0">
        {/* QR Code */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
          <div className="rounded-xl bg-white p-3 shadow-xs border">
            <QRCodeSVG value={order.trackingUrl} size={184} level="M" />
          </div>
          <p className="mt-3 text-xs font-semibold text-slate-700 dark:text-slate-200">
            Escaneá con el celular del cliente
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Abre los datos SINPE, botones de copiar y carga de comprobante.
          </p>
          <a
            href={order.trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 hover:border-blue-300 active:scale-95 transition dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
          >
            Abrir enlace del pase <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {/* 3 Copyable Fields + Numbers + Upload */}
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 space-y-1.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Teléfono destino
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy('phone', sinpe.receiverPhone)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {copiedField === 'phone' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <p className="font-mono text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {formatSinpePhone(sinpe.receiverPhone)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {sinpe.receiverHolder}
                {sinpe.receiverBank ? ` · ${sinpe.receiverBank}` : ''}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 space-y-1.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Monto exacto
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy('amount', String(order.totalAmount))}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  {copiedField === 'amount' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <p className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                {formatCRC(order.totalAmount)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Transferencia SINPE</p>
            </div>

            <div className="sm:col-span-2 xl:col-span-1 rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-3 space-y-1.5 dark:border-blue-800/60 dark:bg-blue-950/30">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                  Referencia SINPE
                </p>
                <button
                  type="button"
                  onClick={() => handleCopy('ref', order.publicReference)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
                >
                  {copiedField === 'ref' ? (
                    <>
                      <Check className="h-3 w-3" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <p className="font-mono text-lg font-extrabold tracking-tight text-blue-800 dark:text-blue-200 whitespace-nowrap">
                {order.publicReference}
              </p>
              <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80">
                Colocar en detalle
              </p>
            </div>
          </div>

          {sinpe.detailNotice ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/40 dark:text-amber-100">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p className="min-w-0 break-words">
                <strong>Importante:</strong> {sinpe.detailNotice} Usá el código{' '}
                <strong className="font-mono">{order.publicReference}</strong>.
              </p>
            </div>
          ) : null}

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-700">
              Números reservados ({order.numbers.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {order.numbers.map((num) => (
                <span
                  key={num}
                  className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 font-mono text-xs font-bold text-slate-800"
                >
                  {num}
                </span>
              ))}
            </div>
          </div>

          {currentOrderStatus === 'CONFIRMED' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  ¡Pago aprobado y fichas confirmadas! Tu comisión ya fue acreditada.
                </span>
              </div>
              {autoResetSeconds !== null && !autoResetCancelled ? (
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span>Nueva venta en {autoResetSeconds}s</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoResetCancelled(true);
                      setAutoResetSeconds(null);
                    }}
                    className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-100"
                  >
                    Quedarme aquí
                  </button>
                </div>
              ) : null}
            </div>
          ) : currentOrderStatus === 'CANCELLED' ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              <span>Este pedido fue anulado.</span>
            </div>
          ) : hasAnyProof ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  ¡Comprobante recibido! El pedido ya está en revisión SINPE para aprobación.
                </span>
              </div>
              {autoResetSeconds !== null && !autoResetCancelled ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">Nueva venta en {autoResetSeconds}s</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoResetCancelled(true);
                      setAutoResetSeconds(null);
                    }}
                    className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-100"
                  >
                    Quedarme aquí
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 break-words">
                  Adjuntar comprobante desde esta terminal (opcional si el cliente ya lo sube desde su
                  teléfono o WhatsApp):
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                  <Clock className="h-3 w-3 animate-pulse" />
                  Esperando comprobante...
                </span>
              </div>

              {uploadError ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {uploadError}
                </div>
              ) : null}

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setUploadError(null);
                }}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                className="hidden"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setUploadError(null);
                }}
              />

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Camera className="h-4 w-4 shrink-0" />
                  Tomar foto
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  Subir archivo
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-emerald-700 active:scale-95 transition"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  Enviar al cliente por WhatsApp
                </a>
              </div>

              {selectedFile ? (
                <div className="min-w-0 overflow-hidden flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 dark:border-blue-800/60 dark:bg-blue-950/50">
                  <span className="block min-w-0 max-w-full flex-1 text-xs font-medium text-blue-900 dark:text-blue-100 truncate">
                    {selectedFile.name}
                  </span>
                  <button
                    type="button"
                    disabled={uploadMutation.isPending}
                    onClick={() => uploadMutation.mutate(selectedFile)}
                    className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
                  >
                    {uploadMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Enviar comprobante
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
