'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Smartphone,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import { buildWhatsAppUrl, usePreferDesktopWhatsApp } from '@/lib/whatsapp';
import { uploadProofRequest, type PublicOrderDetail } from '@/services/checkout';

interface PendingSinpeOrderCardProps {
  order: PublicOrderDetail;
  accessToken: string;
}

function formatSinpePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return phone;
}

export function PendingSinpeOrderCard({ order, accessToken }: PendingSinpeOrderCardProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [copiedField, setCopiedField] = useState<'phone' | 'amount' | 'ref' | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedOk, setUploadedOk] = useState(false);

  const sinpe = order.sinpeInstructions;

  const uploadMutation = useMutation({
    mutationFn: (file: File) =>
      uploadProofRequest({
        publicReference: order.publicReference,
        accessToken,
        file,
      }),
    onSuccess: () => {
      setUploadedOk(true);
      setUploadError(null);
      setSelectedFile(null);
      void queryClient.invalidateQueries({
        queryKey: ['public-order', order.publicReference, accessToken],
      });
    },
    onError: (err) => {
      setUploadError(err instanceof ApiError ? err.message : 'No se pudo subir el comprobante');
    },
  });

  if (!sinpe || order.status !== 'PENDING_PAYMENT') {
    return null;
  }

  const handleCopy = async (field: 'phone' | 'amount' | 'ref', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const preferDesktopWhatsApp = usePreferDesktopWhatsApp();
  const whatsappText = `Hola, adjunto mi comprobante SINPE Móvil para el pase ${order.publicReference} (${order.campaign.title}) por ${formatCRC(order.totalAmount)}.`;
  const whatsappHref = buildWhatsAppUrl(
    sinpe.receiverPhone,
    whatsappText,
    preferDesktopWhatsApp,
  );

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-blue-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <div className="flex items-center gap-2 text-blue-700">
          <Smartphone className="h-5 w-5" />
          <h2 className="text-base sm:text-lg font-bold">Pago por SINPE Móvil</h2>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
          Pendiente de pago
        </span>
      </div>

      <p className="text-xs sm:text-sm text-slate-600">
        {sinpe.instructions ||
          'Copiá cada dato para realizar la transferencia desde tu app bancaria y luego enviá o subí tu comprobante.'}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-slate-400">Teléfono destino</p>
            <p className="font-mono text-base font-extrabold text-slate-900 truncate">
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

        <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-blue-600">Referencia SINPE</p>
            <p className="font-mono text-sm font-extrabold text-blue-700 truncate">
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
        <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <p>
            <strong>Importante:</strong> {sinpe.detailNotice} Usá el código{' '}
            <strong className="font-mono">{order.publicReference}</strong>.
          </p>
        </div>
      ) : null}

      {uploadedOk ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Comprobante recibido. Tu pago quedó en verificación.</span>
        </div>
      ) : (
        <div className="space-y-3 border-t pt-4">
          {uploadError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {uploadError}
            </div>
          ) : null}

          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setSelectedFile(file);
              setUploadError(null);
            }}
          />

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {selectedFile ? selectedFile.name : 'Seleccionar comprobante'}
              </span>
            </button>

            {selectedFile ? (
              <button
                type="button"
                disabled={uploadMutation.isPending}
                onClick={() => uploadMutation.mutate(selectedFile)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {uploadMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Subir comprobante
              </button>
            ) : null}

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              Enviar por WhatsApp
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
