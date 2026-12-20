'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AppSelect } from '@/components/ui/app-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { FieldErrorTooltip } from '@/components/ui/field-error-tooltip';
import { NumberStepper } from '@/components/ui/number-stepper';
import { NumberPicker } from '@/components/shared/number-picker';
import { SellerSinpeQrCard } from '@/components/seller/seller-sinpe-qr-card';
import { ApiError } from '@/lib/api';
import {
  normalizePhoneInput,
  sanitizeInputText,
  validateCustomerField,
  type CustomerFieldName,
} from '@/lib/form-validators';
import { formatCRC } from '@/lib/utils';
import { checkCampaignNumbersRequest } from '@/services/campaigns';
import {
  createSellerOrderRequest,
  listPosCampaignsRequest,
  previewSellerRandomNumbersRequest,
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
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
  }>({});
  const [touchedFields, setTouchedFields] = useState<Partial<Record<CustomerFieldName, boolean>>>({});
  const [createdOrder, setCreatedOrder] = useState<SellerOrderCreated | null>(null);
  const [rotationsUsed, setRotationsUsed] = useState(0);
  const [previewNonce, setPreviewNonce] = useState(0);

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
    setComboId((prev) => {
      if (!selectedCampaign) return '';
      return selectedCampaign.combos.some((c) => c.id === prev) ? prev : '';
    });
    setIncludeInverse(false);
    setManualNumbers([]);
    if (selectedCampaign?.allowManualSelection === false) {
      setSelectionMode('RANDOM');
    }
  }, [selectedCampaign]);

  const selectedCombo = useMemo(
    () => selectedCampaign?.combos.find((c) => c.id === comboId) ?? null,
    [selectedCampaign, comboId],
  );

  const estimatedTotal = useMemo(() => {
    if (!selectedCombo) return 0;
    const packageCount = includeInverse ? quantity * 2 : quantity;
    return selectedCombo.price * packageCount;
  }, [selectedCombo, quantity, includeInverse]);

  const totalFichasNeeded = useMemo(() => {
    if (!selectedCombo) return 0;
    const base = selectedCombo.fichaQuantity * quantity;
    return includeInverse ? base * 2 : base;
  }, [selectedCombo, quantity, includeInverse]);

  const inversePreviewPairs = useMemo(() => {
    if (selectionMode !== 'MANUAL' || !includeInverse || !selectedCampaign) return [];
    const digits = Math.max(1, selectedCampaign.digits);
    const maxPool = Math.min(100000, Math.max(10, selectedCampaign.totalFichas));
    const baseSet = new Set(manualNumbers);
    return manualNumbers.map((raw) => {
      const padded = raw.padStart(digits, '0');
      const inverse = padded.split('').reverse().join('');
      const invVal = Number.parseInt(inverse, 10);
      const isPalindrome = inverse === padded;
      const outOfRange = Number.isNaN(invVal) || invVal < 0 || invVal >= maxPool;
      const duplicatesBase = baseSet.has(inverse);
      return {
        source: padded,
        inverse,
        invalidReason: isPalindrome
          ? 'Capicúa'
          : outOfRange
            ? 'Fuera de rango'
            : duplicatesBase
              ? 'Ya elegido'
              : null,
      };
    });
  }, [selectionMode, includeInverse, selectedCampaign, manualNumbers]);

  const inversesToCheck = useMemo(
    () =>
      inversePreviewPairs
        .filter((p) => !p.invalidReason)
        .map((p) => p.inverse),
    [inversePreviewPairs],
  );

  const { data: inverseCheckData, isFetching: checkingInverses } = useQuery({
    queryKey: ['pos-inverse-check', selectedCampaign?.id, inversesToCheck.join(',')],
    queryFn: () => checkCampaignNumbersRequest(selectedCampaign!.id, inversesToCheck),
    enabled: Boolean(selectedCampaign?.id) && inversesToCheck.length > 0,
    staleTime: 10_000,
  });

  const inverseAvailabilityMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const item of inverseCheckData?.results ?? []) {
      if (item.normalized) {
        map.set(item.normalized, item.valid && item.available);
      }
    }
    return map;
  }, [inverseCheckData]);

  const baseFichasCount = selectedCombo ? selectedCombo.fichaQuantity * quantity : 0;
  const maxRegenerations = selectedCampaign?.maxRegenerations ?? 0;
  const remainingRotations = Math.max(0, maxRegenerations - rotationsUsed);

  useEffect(() => {
    setRotationsUsed(0);
  }, [campaignId, comboId, quantity, includeInverse, selectionMode]);

  const { data: randomPreviewData, isFetching: loadingRandomPreview } = useQuery({
    queryKey: [
      'seller-random-preview',
      selectedCampaign?.id,
      baseFichasCount,
      includeInverse,
      previewNonce,
    ],
    queryFn: () =>
      previewSellerRandomNumbersRequest(selectedCampaign!.id, {
        fichaQuantity: baseFichasCount,
        includeInverse,
      }),
    enabled:
      !createdOrder &&
      selectionMode === 'RANDOM' &&
      Boolean(selectedCampaign?.id) &&
      baseFichasCount > 0,
    staleTime: 0,
  });

  const randomPreviewNumbers = randomPreviewData?.numbers ?? [];

  const hasDraftChanges = Boolean(
    comboId ||
      manualNumbers.length > 0 ||
      selectionMode === 'MANUAL' ||
      quantity > 1 ||
      includeInverse ||
      rotationsUsed > 0 ||
      fullName.trim() ||
      phone.trim() ||
      email.trim(),
  );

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
    setComboId('');
    setFullName('');
    setPhone('');
    setEmail('');
    setManualNumbers([]);
    setSelectionMode('RANDOM');
    setPaymentMethod('CASH');
    setQuantity(1);
    setIncludeInverse(false);
    setRotationsUsed(0);
    setPreviewNonce((n) => n + 1);
    setErrorMsg(null);
    setFieldErrors({});
    setTouchedFields({});
  };

  const handleCustomerFieldChange = (field: CustomerFieldName, value: string) => {
    if (field === 'fullName') setFullName(value);
    else if (field === 'phone') setPhone(value);
    else setEmail(value);

    if (touchedFields[field] || fieldErrors[field]) {
      setFieldErrors((prev) => ({
        ...prev,
        [field]: validateCustomerField(field, value),
      }));
    }
  };

  const handleCustomerFieldBlur = (field: CustomerFieldName, value: string) => {
    setTouchedFields((prev) => ({ ...prev, [field]: true }));
    setFieldErrors((prev) => ({
      ...prev,
      [field]: validateCustomerField(field, value),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});
    if (!selectedCampaign || !selectedCombo) {
      setErrorMsg('Seleccioná una campaña y un combo válidos.');
      return;
    }

    if (selectionMode === 'MANUAL' && selectedCampaign.allowManualSelection !== false) {
      if (manualNumbers.length === 0) {
        setErrorMsg('Seleccioná al menos un número o cambiá a Aleatorios (Automático).');
        return;
      }
    }
    const useManual =
      selectionMode === 'MANUAL' &&
      selectedCampaign.allowManualSelection !== false &&
      manualNumbers.length > 0;

    const cleanName = sanitizeInputText(fullName);
    const cleanEmail = email.trim().toLowerCase();
    const nextFieldErrors: { fullName?: string; phone?: string; email?: string } = {
      fullName: validateCustomerField('fullName', fullName),
      phone: validateCustomerField('phone', phone),
      email: validateCustomerField('email', email),
    };
    setTouchedFields({ fullName: true, phone: true, email: true });

    if (nextFieldErrors.fullName || nextFieldErrors.phone || nextFieldErrors.email) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    createMutation.mutate({
      campaignId: selectedCampaign.id,
      comboId: selectedCombo.id,
      quantity,
      selectionMode: useManual ? 'MANUAL' : 'RANDOM',
      selectedNumbers: useManual
        ? manualNumbers.slice(0, baseFichasCount)
        : randomPreviewNumbers.length > 0
          ? randomPreviewNumbers
          : undefined,
      includeInverse,
      paymentMethod,
      idempotencyKey:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      customer: {
        fullName: cleanName,
        phone: normalizePhoneInput(phone),
        email: cleanEmail || null,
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
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Venta en Efectivo Confirmada
              </h1>
              <p className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400">
                {createdOrder.publicReference}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="self-start sm:self-auto shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Nueva venta
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-50 border p-3 dark:border-slate-800 dark:bg-slate-950">
            <p className="text-[11px] font-bold uppercase text-slate-400">Cobrado al cliente</p>
            <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
              {formatCRC(createdOrder.totalAmount)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <p className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              Tu comisión
            </p>
            <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatCRC(createdOrder.commissionAmount)}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 dark:border-blue-900/60 dark:bg-blue-950/30">
            <p className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
              Neto a entregar
            </p>
            <p className="text-lg font-extrabold text-blue-800 dark:text-blue-300">
              {formatCRC(createdOrder.netPlatformAmount)}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            Números asignados ({createdOrder.numbers.length}):
          </p>
          <div className="flex flex-wrap gap-2">
            {createdOrder.numbers.map((num) => (
              <span
                key={num}
                className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-sm font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300"
              >
                {num}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            Cliente:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {createdOrder.customer.fullName}
            </strong>{' '}
            ({createdOrder.customer.phone})
          </span>
          <a
            href={createdOrder.trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            Ver pase digital <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <AdminPageHeader
        icon={ShoppingBag}
        title="Punto de Venta"
        subtitle="Emití pases en efectivo o generá un QR SINPE Móvil para que el cliente pague desde su banco."
      />

      {isLoading ? (
        <div className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Cargando campañas activas...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
          No hay campañas activas disponibles para vender en este momento.
        </div>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-5 dark:border-slate-800 dark:bg-slate-900"
        >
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
              <AppSelect
                value={campaignId}
                onChange={setCampaignId}
                ariaLabel="Campaña"
                options={campaigns.map((c) => ({
                  value: c.id,
                  label: c.title,
                  hint: `${c.remainingFichas} disp.`,
                }))}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Combo / Paquete
              </label>
              <AppSelect
                value={comboId}
                onChange={(val) => {
                  setComboId(val);
                  setManualNumbers([]);
                }}
                placeholder="Seleccioná un combo"
                ariaLabel="Combo o paquete"
                options={[
                  { value: '', label: 'Seleccioná un combo' },
                  ...(selectedCampaign?.combos ?? []).map((combo) => ({
                    value: combo.id,
                    label: `${combo.name} — ${formatCRC(combo.price)}`,
                    hint: `${combo.fichaQuantity} fichas`,
                  })),
                ]}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Cantidad
              </label>
              <NumberStepper
                value={quantity}
                onChange={setQuantity}
                min={1}
                max={10}
                step={1}
                ariaLabel="Cantidad de combos"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Selección de números
              </label>
              <AppSelect
                value={selectionMode}
                onChange={(val) => {
                  setSelectionMode(val as 'RANDOM' | 'MANUAL');
                  setManualNumbers([]);
                }}
                disabled={selectedCampaign?.allowManualSelection === false}
                ariaLabel="Selección de números"
                options={[
                  { value: 'RANDOM', label: 'Aleatorios (Automático)' },
                  ...(selectedCampaign?.allowManualSelection !== false
                    ? [{ value: 'MANUAL', label: 'Elegir números (Manual / Híbrido)' }]
                    : []),
                ]}
              />
            </div>

            <div className="flex items-end">
              {selectedCampaign?.enableInverseNumbers ? (
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeInverse}
                  onClick={() => setIncludeInverse((prev) => !prev)}
                  className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-sm font-medium transition active:scale-[0.99] ${
                    includeInverse
                      ? 'border-blue-500 bg-blue-50/70 text-blue-900 dark:border-blue-500/80 dark:bg-blue-950/40 dark:text-blue-100'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  <span>Incluir inversos</span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                      includeInverse ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        includeInverse ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>
              ) : (
                <div className="flex h-10 w-full items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  Total fichas:{' '}
                  <strong className="ml-1 text-slate-800 dark:text-slate-200">
                    {totalFichasNeeded}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {selectionMode === 'RANDOM' && selectedCampaign && selectedCombo ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Vista previa de números aleatorios ({randomPreviewNumbers.length} fichas)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {maxRegenerations > 0
                      ? includeInverse
                        ? 'Incluye pares con su inverso. Podés rotar antes de confirmar.'
                        : 'Podés rotar los números antes de confirmar la venta.'
                      : 'Asignación aleatoria directa sin rotación en esta campaña.'}
                  </p>
                </div>
                {maxRegenerations > 0 ? (
                  <button
                    type="button"
                    disabled={loadingRandomPreview || remainingRotations <= 0}
                    onClick={() => {
                      if (remainingRotations <= 0) return;
                      setRotationsUsed((prev) => prev + 1);
                      setPreviewNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 active:scale-95 transition dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingRandomPreview ? 'animate-spin' : ''}`}
                    />
                    {remainingRotations > 0
                      ? `Rotar números (${remainingRotations} rest.)`
                      : 'Sin rotaciones restantes'}
                  </button>
                ) : null}
              </div>

              {loadingRandomPreview && randomPreviewNumbers.length === 0 ? (
                <p className="text-xs text-slate-500">Generando combinación disponible...</p>
              ) : randomPreviewNumbers.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {randomPreviewNumbers.map((num) => (
                    <span
                      key={num}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {num}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {selectionMode === 'MANUAL' && selectedCampaign && selectedCombo ? (
            <div className="space-y-3">
              <NumberPicker
                campaignId={selectedCampaign.id}
                totalFichas={selectedCampaign.totalFichas}
                digits={selectedCampaign.digits}
                maxSelectable={selectedCombo.fichaQuantity * quantity}
                selectedNumbers={manualNumbers}
                onChange={setManualNumbers}
              />

              {manualNumbers.length > 0 &&
              manualNumbers.length < selectedCombo.fichaQuantity * quantity ? (
                <p className="rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-medium text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                  Elegiste <strong>{manualNumbers.length}</strong> de{' '}
                  <strong>{selectedCombo.fichaQuantity * quantity}</strong> fichas; las{' '}
                  <strong>{selectedCombo.fichaQuantity * quantity - manualNumbers.length}</strong>{' '}
                  restantes se asignarán al azar automáticamente.
                </p>
              ) : null}

              {includeInverse && inversePreviewPairs.length > 0 ? (
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3.5 space-y-2 dark:border-blue-900/60 dark:bg-blue-950/30">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-blue-900 dark:text-blue-200">
                      Vista previa de inversos ({manualNumbers.length} base + {manualNumbers.length}{' '}
                      inversos = {manualNumbers.length * 2} fichas)
                    </span>
                    {checkingInverses ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Verificando...
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {inversePreviewPairs.map((pair) => {
                      const available = !pair.invalidReason
                        ? inverseAvailabilityMap.get(pair.inverse)
                        : false;
                      const isWarning = Boolean(pair.invalidReason || available === false);
                      return (
                        <span
                          key={pair.source}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                            isWarning
                              ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                          }`}
                        >
                          <span>{pair.source}</span>
                          <span className="text-slate-400">→</span>
                          <span>{pair.inverse}</span>
                          {pair.invalidReason ? (
                            <span className="font-sans text-[10px] font-bold">
                              ({pair.invalidReason} · reemplazo azar)
                            </span>
                          ) : available === false ? (
                            <span className="font-sans text-[10px] font-bold">
                              (Ocupado · reemplazo azar)
                            </span>
                          ) : null}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="border-t pt-4 space-y-4 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Datos del cliente
            </h2>
            <div className="grid gap-4 sm:grid-cols-3 items-start">
              <div className="relative">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => handleCustomerFieldChange('fullName', e.target.value)}
                  onBlur={(e) => handleCustomerFieldBlur('fullName', e.target.value)}
                  placeholder="Ej. Carlos Mora"
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    fieldErrors.fullName
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={fieldErrors.fullName} />
              </div>
              <div className="relative">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Teléfono / WhatsApp *
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => handleCustomerFieldChange('phone', e.target.value)}
                  onBlur={(e) => handleCustomerFieldBlur('phone', e.target.value)}
                  placeholder="88887777"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    fieldErrors.phone
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={fieldErrors.phone} />
              </div>
              <div className="relative">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => handleCustomerFieldChange('email', e.target.value)}
                  onBlur={(e) => handleCustomerFieldBlur('email', e.target.value)}
                  placeholder="cliente@correo.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 ${
                    fieldErrors.email
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                      : 'border-slate-300 focus:border-blue-500 focus:ring-blue-500/20 dark:border-slate-700'
                  }`}
                />
                <FieldErrorTooltip message={fieldErrors.email} />
              </div>
            </div>
          </div>

          <div className="border-t pt-4 space-y-3 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Método de pago</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'CASH'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 dark:bg-emerald-950/35'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/70'
                }`}
              >
                <Banknote
                  className={`h-6 w-6 shrink-0 ${
                    paymentMethod === 'CASH'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Efectivo</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Confirmación inmediata. Suma el neto a tu saldo de caja.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('SINPE_MOVIL')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  paymentMethod === 'SINPE_MOVIL'
                    ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 dark:bg-blue-950/35'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/70'
                }`}
              >
                <QrCode
                  className={`h-6 w-6 shrink-0 ${
                    paymentMethod === 'SINPE_MOVIL'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    SINPE Móvil (Generar QR)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    El cliente escanea el QR, paga al SINPE de Premiático y sube el comprobante.
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total a cobrar ({totalFichasNeeded} fichas)
              </p>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                {formatCRC(estimatedTotal)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {hasDraftChanges ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  disabled={createMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RotateCcw className="h-4 w-4" />
                  Limpiar todo
                </button>
              ) : null}

              <button
                type="submit"
                disabled={createMutation.isPending || !selectedCombo}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {paymentMethod === 'SINPE_MOVIL' ? 'Generar QR SINPE' : 'Confirmar venta en efectivo'}
              </button>
            </div>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        title="¿Limpiar borrador de venta?"
        description="Se borrarán los datos del cliente y los números seleccionados."
        confirmLabel="Limpiar todo"
        variant="danger"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          handleReset();
        }}
      />
    </div>
  );
}
