'use client';

import { useMutation } from '@tanstack/react-query';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import { uploadSellerProofRequest, type SellerOrderCreated } from '@/services/sellers';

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'amount' | 'ref' | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [proofUploaded, setProofUploaded] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const sinpe = order.sinpeInstructions;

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

  const customerDigits = order.customer.phone.replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    `Hola ${order.customer.fullName}, aquí tenés los datos para pagar tu pase ${order.publicReference} (${order.campaignTitle}):\n• SINPE Móvil: ${formatSinpePhone(sinpe.receiverPhone)}\n• Monto exacto: ${formatCRC(order.totalAmount)}\n• Detalle/Referencia: ${order.publicReference}\n\nTambién podés ver tu pase y subir el comprobante aquí: ${order.trackingUrl}`,
  );
  const whatsappHref = customerDigits
    ? `https://wa.me/${customerDigits.length === 8 ? `506${customerDigits}` : customerDigits}?text=${whatsappText}`
    : `https://wa.me/?text=${whatsappText}`;

  return (
    <div className="rounded-2xl border border-blue-200 bg-white p-4 sm:p-6 shadow-sm space-y-5 overflow-hidden dark:border-blue-900/60 dark:bg-slate-900">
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

        <button
          type="button"
          onClick={onReset}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Nueva venta
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[240px_1fr] items-start">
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
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-slate-400">Teléfono destino</p>
                <p className="font-mono text-base font-extrabold text-slate-900">
                  {formatSinpePhone(sinpe.receiverPhone)}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{sinpe.receiverHolder}</p>
                {sinpe.receiverBank ? (
                  <p className="text-[11px] text-slate-400 truncate">{sinpe.receiverBank}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => handleCopy('phone', sinpe.receiverPhone)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedField === 'phone' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-slate-400">Monto exacto</p>
                <p className="text-base font-extrabold text-slate-900">
                  {formatCRC(order.totalAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('amount', String(order.totalAmount))}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                {copiedField === 'amount' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-2.5 dark:border-blue-800/60 dark:bg-blue-950/30">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase text-blue-600 dark:text-blue-400">
                  Referencia / Detalle SINPE
                </p>
                <p className="font-mono text-sm font-extrabold text-blue-700 dark:text-blue-200 truncate">
                  {order.publicReference}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('ref', order.publicReference)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {copiedField === 'ref' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </>
                )}
              </button>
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

          {proofUploaded ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Comprobante subido. El pase quedó en verificación para aprobación administrativa.
              </span>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 p-3.5 sm:p-4 space-y-3 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 break-words">
                Adjuntar comprobante desde esta terminal (opcional si el cliente ya lo sube desde su
                teléfono o WhatsApp):
              </p>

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
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 dark:border-blue-800/60 dark:bg-blue-950/50">
                  <span className="min-w-0 flex-1 text-xs font-medium text-blue-900 dark:text-blue-100 truncate">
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
