'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Banknote,
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NumberPicker } from '@/components/number-picker';
import { SellerSinpeQrCard } from '@/components/seller/seller-sinpe-qr-card';
import { ApiError } from '@/lib/api';
import { formatCRC } from '@/lib/utils';
import {
  createSellerOrderRequest,
  listPosCampaignsRequest,
  type SellerOrderCreated,
} from '@/services/sellers';

export default function SellerPosPage() {
  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ['seller-pos-campaigns'],
    queryFn: listPosCampaignsRequest,
  });

  const [campaignId, setCampaignId] = useState('');
  const [comboId, setComboId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selectionMode, setSelectionMode] = useState<'RANDOM' | 'MANUAL'>('RANDOM');
  const [manualNumbers, setManualNumbers] = useState<string[]>([]);
  const [includeInverse, setIncludeInverse] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'SINPE_MOVIL'>('CASH');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<SellerOrderCreated | null>(null);

  useEffect(() => {
    const firstCampaign = campaigns[0];
    if (firstCampaign && !campaignId) {
      setCampaignId(firstCampaign.id);
    }
  }, [campaigns, campaignId]);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === campaignId) ?? null,
    [campaigns, campaignId],
  );

  useEffect(() => {
    const firstCombo = selectedCampaign?.combos[0];
    if (selectedCampaign && firstCombo) {
      const exists = selectedCampaign.combos.some((c) => c.id === comboId);
      if (!exists) {
        setComboId(firstCombo.id);
      }
    } else {
      setComboId('');
    }
    setIncludeInverse(false);
    setManualNumbers([]);
    if (selectedCampaign?.allowManualSelection === false) {
      setSelectionMode('RANDOM');
    }
  }, [selectedCampaign, comboId]);

  const selectedCombo = useMemo(
    () => selectedCampaign?.combos.find((c) => c.id === comboId) ?? null,
    [selectedCampaign, comboId],
  );

  const estimatedTotal = useMemo(() => {
    if (!selectedCombo) return 0;
    const inversePrice = Math.max(100, Math.round(selectedCombo.price * 0.5));
    return selectedCombo.price * quantity + (includeInverse ? inversePrice * quantity : 0);
  }, [selectedCombo, quantity, includeInverse]);

  const totalFichasNeeded = useMemo(() => {
    if (!selectedCombo) return 0;
    const base = selectedCombo.fichaQuantity * quantity;
    return includeInverse ? base * 2 : base;
  }, [selectedCombo, quantity, includeInverse]);

  const createMutation = useMutation({
    mutationFn: createSellerOrderRequest,
    onSuccess: (data) => {
      setErrorMsg(null);
      setCreatedOrder(data);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo registrar la venta');
    },
  });

  const handleReset = () => {
    setCreatedOrder(null);
    setFullName('');
    setPhone('');
    setEmail('');
    setManualNumbers([]);
    setQuantity(1);
    setIncludeInverse(false);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedCampaign || !selectedCombo) {
      setErrorMsg('Seleccioná una campaña y un combo válidos.');
      return;
    }

    const baseFichasCount = selectedCombo.fichaQuantity * quantity;
    const useManual =
      selectionMode === 'MANUAL' &&
      selectedCampaign.allowManualSelection !== false &&
      manualNumbers.length > 0;

    createMutation.mutate({
      campaignId: selectedCampaign.id,
      comboId: selectedCombo.id,
      quantity,
      selectionMode: useManual ? 'MANUAL' : 'RANDOM',
      selectedNumbers: useManual ? manualNumbers.slice(0, baseFichasCount) : undefined,
      includeInverse,
      paymentMethod,
      idempotencyKey:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      customer: {
        fullName,
        phone,
        email: email.trim() || null,
      },
    });
  };

  if (createdOrder) {
    if (createdOrder.paymentMethod === 'SINPE_MOVIL') {
      return (
        <div className="mx-auto max-w-4xl space-y-4">
          <SellerSinpeQrCard order={createdOrder} onReset={handleReset} />
        </div>
      );
    }

    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Venta en Efectivo Confirmada
              </h1>
              <p className="font-mono text-sm font-bold text-blue-700">
                {createdOrder.publicReference}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Nueva venta
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-50 border p-3">
            <p className="text-[11px] font-bold uppercase text-slate-400">Cobrado al cliente</p>
            <p className="text-lg font-extrabold text-slate-900">
              {formatCRC(createdOrder.totalAmount)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <p className="text-[11px] font-bold uppercase text-emerald-700">Tu comisión</p>
            <p className="text-lg font-extrabold text-emerald-700">
              {formatCRC(createdOrder.commissionAmount)}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3">
            <p className="text-[11px] font-bold uppercase text-blue-700">Neto a entregar</p>
            <p className="text-lg font-extrabold text-blue-800">
              {formatCRC(createdOrder.netPlatformAmount)}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">
            Números asignados ({createdOrder.numbers.length}):
          </p>
          <div className="flex flex-wrap gap-2">
            {createdOrder.numbers.map((num) => (
              <span
                key={num}
                className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-sm font-bold text-blue-700"
              >
                {num}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-slate-500">
          <span>
            Cliente: <strong className="text-slate-700">{createdOrder.customer.fullName}</strong> (
            {createdOrder.customer.phone})
          </span>
          <a
            href={createdOrder.trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
          >
            Ver pase digital <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="h-6 w-6 text-blue-600" />
            Punto de Venta
          </h1>
          <p className="text-sm text-slate-500">
            Emití pases en efectivo o generá un QR SINPE Móvil para que el cliente pague desde su
            banco.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
          Cargando campañas activas...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800">
          No hay campañas activas disponibles para vender en este momento.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-5">
          {errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Campaña
              </label>
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium bg-white"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.remainingFichas} disp.)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Combo / Paquete
              </label>
              <select
                value={comboId}
                onChange={(e) => setComboId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium bg-white"
              >
                {selectedCampaign?.combos.map((combo) => (
                  <option key={combo.id} value={combo.id}>
                    {combo.name} — {formatCRC(combo.price)} ({combo.fichaQuantity} fichas)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Cantidad
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Selección de números
              </label>
              <select
                value={selectionMode}
                onChange={(e) => {
                  setSelectionMode(e.target.value as 'RANDOM' | 'MANUAL');
                  setManualNumbers([]);
                }}
                disabled={selectedCampaign?.allowManualSelection === false}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white disabled:opacity-60"
              >
                <option value="RANDOM">Aleatorios (Automático)</option>
                {selectedCampaign?.allowManualSelection !== false ? (
                  <option value="MANUAL">Elegir números (Manual / Híbrido)</option>
                ) : null}
              </select>
            </div>

            <div className="flex items-end">
              {selectedCampaign?.enableInverseNumbers ? (
                <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInverse}
                    onChange={(e) => setIncludeInverse(e.target.checked)}
                    className="h-4 w-4 rounded text-blue-600"
                  />
                  <span>Incluir inversos</span>
                </label>
              ) : (
                <div className="w-full rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs text-slate-400">
                  Total fichas: <strong className="text-slate-700">{totalFichasNeeded}</strong>
                </div>
              )}
            </div>
          </div>

          {selectionMode === 'MANUAL' && selectedCampaign && selectedCombo ? (
            <NumberPicker
              campaignId={selectedCampaign.id}
              totalFichas={selectedCampaign.totalFichas}
              digits={selectedCampaign.digits}
              maxSelectable={selectedCombo.fichaQuantity * quantity}
              selectedNumbers={manualNumbers}
              onChange={setManualNumbers}
            />
          ) : null}

          <div className="border-t pt-4 space-y-4">
            <h2 className="text-sm font-bold text-slate-800">Datos del cliente</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Nombre completo *
                </label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Carlos Mora"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Teléfono / WhatsApp *
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="88887777"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="cliente@correo.com"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="border-t pt-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Método de pago</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'CASH'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Banknote
                  className={`h-6 w-6 shrink-0 ${
                    paymentMethod === 'CASH' ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">Efectivo</p>
                  <p className="text-xs text-slate-500">
                    Confirmación inmediata. Suma el neto a tu saldo de caja.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('SINPE_MOVIL')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'SINPE_MOVIL'
                    ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <QrCode
                  className={`h-6 w-6 shrink-0 ${
                    paymentMethod === 'SINPE_MOVIL' ? 'text-blue-600' : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900">SINPE Móvil (Generar QR)</p>
                  <p className="text-xs text-slate-500">
                    El cliente escanea el QR, paga al SINPE de Premiático y sube el comprobante.
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
            <div>
              <p className="text-xs text-slate-500">Total a cobrar ({totalFichasNeeded} fichas)</p>
              <p className="text-2xl font-extrabold text-slate-900">{formatCRC(estimatedTotal)}</p>
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending || !selectedCombo}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {paymentMethod === 'SINPE_MOVIL' ? 'Generar QR SINPE' : 'Confirmar venta en efectivo'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
