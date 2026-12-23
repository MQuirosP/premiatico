'use client';

import { Check, Loader2, X, ZoomIn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ImageLightboxModal } from '@/components/ui/image-lightbox-modal';
import { formatCRC } from '@/lib/utils';

export interface ProofModalPaymentInfo {
  id: string;
  amount: number;
  status: string;
  order: {
    publicReference: string;
    customer: { fullName: string };
    campaign: { title: string };
  };
}

interface ProofReviewModalProps {
  selectedProof: {
    payment: ProofModalPaymentInfo;
    url: string;
    mimeType: string;
  } | null;
  statusLabel: string;
  rejectReason: string;
  onRejectReasonChange: (value: string) => void;
  onClose: () => void;
  onApprove: (paymentId: string) => void;
  onReject: (paymentId: string, reason: string) => void;
  isSubmitting: boolean;
}

export function ProofReviewModal({
  selectedProof,
  statusLabel,
  rejectReason,
  onRejectReasonChange,
  onClose,
  onApprove,
  onReject,
  isSubmitting,
}: ProofReviewModalProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    if (!selectedProof) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting && !lightboxOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedProof, isSubmitting, lightboxOpen, onClose]);

  if (!selectedProof) return null;

  const isImageProof = selectedProof.mimeType.startsWith('image/');

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="animate-modal-in w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh] dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              Comprobante · {selectedProof.payment.order.publicReference}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {selectedProof.payment.order.campaign.title} ·{' '}
              {selectedProof.payment.order.customer.fullName} ·{' '}
              {formatCRC(selectedProof.payment.amount)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" /> Cerrar
          </button>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center dark:bg-slate-950/70">
          {isImageProof ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="group relative inline-flex items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              title="Ampliar comprobante"
            >
              <img
                src={selectedProof.url}
                alt={`Comprobante ${selectedProof.payment.order.publicReference}`}
                decoding="async"
                className="max-h-[65vh] w-auto rounded-lg object-contain shadow transition group-hover:brightness-95"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur transition group-hover:bg-slate-950">
                <ZoomIn className="h-3.5 w-3.5" />
                Ampliar
              </span>
            </button>
          ) : (
            <iframe
              src={selectedProof.url}
              title={`Comprobante ${selectedProof.payment.order.publicReference}`}
              className="h-[65vh] w-full rounded-lg border bg-white"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          {selectedProof.payment.status === 'UNDER_REVIEW' ? (
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                value={rejectReason}
                onChange={(e) => onRejectReasonChange(e.target.value)}
                placeholder="Motivo de rechazo"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  onReject(
                    selectedProof.payment.id,
                    rejectReason.trim() || 'Comprobante rechazado en revisión manual',
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 active:scale-95 transition"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                {isSubmitting ? 'Procesando...' : 'Rechazar'}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onApprove(selectedProof.payment.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 active:scale-95 transition"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                {isSubmitting ? 'Procesando...' : 'Aprobar pago'}
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Estado actual: <strong>{statusLabel}</strong>
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cerrar
          </button>
        </div>
      </div>

      {isImageProof ? (
        <ImageLightboxModal
          open={lightboxOpen}
          images={[
            {
              url: selectedProof.url,
              alt: `Comprobante ${selectedProof.payment.order.publicReference}`,
            },
          ]}
          activeIndex={0}
          onChangeIndex={() => {}}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </div>
  );
}
