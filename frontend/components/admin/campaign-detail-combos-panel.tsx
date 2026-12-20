'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, Plus, Sparkles, Ticket, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { NumberStepper } from '@/components/ui/number-stepper';
import { ApiError } from '@/lib/api';
import { isCampaignReadOnly } from '@/lib/domain-constants';
import {
  extractPassBaseName,
  getGroupVariantLabel,
  groupDigitalPasses,
  isPassGroupSelected,
  togglePassGroupSelection,
} from '@/lib/pass-groups';
import { formatCRC } from '@/lib/utils';
import {
  createAdminCombo,
  deleteAdminCombo,
  listAdminPasses,
  updateAdminCombo,
  type AdminCampaignDetail,
} from '@/services/campaigns';

interface CampaignDetailCombosPanelProps {
  campaignId: string;
  campaignStatus: string;
  combos: AdminCampaignDetail['combos'];
}

const DEFAULT_FICHA_VALUE = 1000;
const DEFAULT_FICHAS_PER_PASS = 4;
const PRESET_PASS_COUNTS = [1, 2, 3, 4, 5, 6];

function buildComboName(passes: number): string {
  return passes === 1 ? '1 PASE' : `${passes} PASES`;
}

export function CampaignDetailCombosPanel({
  campaignId,
  campaignStatus,
  combos,
}: CampaignDetailCombosPanelProps) {
  const queryClient = useQueryClient();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showQuickGenerator, setShowQuickGenerator] = useState(false);
  const [editingComboId, setEditingComboId] = useState<string | null>(null);

  const [name, setName] = useState('1 PASE');
  const [price, setPrice] = useState('4000');
  const [passQuantity, setPassQuantity] = useState('1');
  const [fichaQuantity, setFichaQuantity] = useState('4');
  const [unitFichaValue, setUnitFichaValue] = useState(String(DEFAULT_FICHA_VALUE));
  const [badgeLabel, setBadgeLabel] = useState('');
  const [selectedPassIds, setSelectedPassIds] = useState<string[]>([]);

  const [nameTouched, setNameTouched] = useState(false);
  const [fichasTouched, setFichasTouched] = useState(false);

  // Estado del generador rápido 1:4
  const [quickFichaValue, setQuickFichaValue] = useState(String(DEFAULT_FICHA_VALUE));
  const [quickFichasPerPass, setQuickFichasPerPass] = useState(String(DEFAULT_FICHAS_PER_PASS));
  const [quickAvailableCounts, setQuickAvailableCounts] = useState<number[]>(PRESET_PASS_COUNTS);
  const [quickSelectedCounts, setQuickSelectedCounts] = useState<number[]>(PRESET_PASS_COUNTS);
  const [customQuickCount, setCustomQuickCount] = useState<number>(10);
  const [quickPassIds, setQuickPassIds] = useState<string[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [comboToDelete, setComboToDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmNoDesignAction, setConfirmNoDesignAction] = useState<'quick' | 'single' | null>(null);

  const canEdit = !isCampaignReadOnly(campaignStatus);

  const { data: passes = [] } = useQuery({
    queryKey: ['admin-passes'],
    queryFn: listAdminPasses,
    enabled: (showAddForm || showQuickGenerator) && canEdit,
  });

  const activePasses = passes.filter((p) => p.isActive);
  const passGroups = useMemo(() => groupDigitalPasses(activePasses), [activePasses]);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['admin-campaign-detail', campaignId] });

  const resetForm = () => {
    setEditingComboId(null);
    setName('1 PASE');
    setPrice(String(DEFAULT_FICHAS_PER_PASS * DEFAULT_FICHA_VALUE));
    setPassQuantity('1');
    setFichaQuantity(String(DEFAULT_FICHAS_PER_PASS));
    setUnitFichaValue(String(DEFAULT_FICHA_VALUE));
    setBadgeLabel('');
    setSelectedPassIds([]);
    setNameTouched(false);
    setFichasTouched(false);
  };

  const openCreateForm = () => {
    resetForm();
    setShowQuickGenerator(false);
    setErrorMsg(null);
    setShowAddForm((prev) => !prev);
  };

  const openEditForm = (combo: AdminCampaignDetail['combos'][number]) => {
    setShowQuickGenerator(false);
    setEditingComboId(combo.id);
    setName(combo.name);
    setPrice(String(combo.price));
    setPassQuantity(String(combo.passQuantity));
    setFichaQuantity(String(combo.fichaQuantity));
    setUnitFichaValue(
      String(Math.max(1, Math.round(combo.price / Math.max(1, combo.fichaQuantity)))),
    );
    setBadgeLabel(combo.badgeLabel ?? '');
    setSelectedPassIds((combo.passItems ?? []).map((pi) => pi.digitalPass.id));
    setNameTouched(true);
    setFichasTouched(true);
    setErrorMsg(null);
    setShowAddForm(true);
  };

  const openQuickGenerator = () => {
    const existingPassCounts = new Set(combos.map((c) => c.passQuantity));
    const availableDefaults = PRESET_PASS_COUNTS.filter((n) => !existingPassCounts.has(n));
    setQuickAvailableCounts(PRESET_PASS_COUNTS);
    setQuickSelectedCounts(
      availableDefaults.length > 0 ? availableDefaults : PRESET_PASS_COUNTS,
    );
    setShowAddForm(false);
    setErrorMsg(null);
    setShowQuickGenerator((prev) => !prev);
  };

  const handleAddCustomQuickCount = () => {
    const nextCount = Math.min(100, Math.max(1, Math.round(customQuickCount)));
    setQuickAvailableCounts((prev) =>
      prev.includes(nextCount) ? prev : [...prev, nextCount].sort((a, b) => a - b),
    );
    setQuickSelectedCounts((prev) => (prev.includes(nextCount) ? prev : [...prev, nextCount]));
  };

  const handlePassQtyChange = (raw: string) => {
    setPassQuantity(raw);
    const passesNum = Math.max(1, Number(raw) || 0);
    const fichaVal = Math.max(1, Number(unitFichaValue) || DEFAULT_FICHA_VALUE);
    if (!raw || Number(raw) < 1) return;

    const nextFichas = passesNum * DEFAULT_FICHAS_PER_PASS;
    if (!editingComboId && !nameTouched) setName(buildComboName(passesNum));
    if (!editingComboId && !fichasTouched) setFichaQuantity(String(nextFichas));
    const effectiveFichas =
      editingComboId || fichasTouched ? Math.max(1, Number(fichaQuantity) || 1) : nextFichas;
    setPrice(String(effectiveFichas * fichaVal));
  };

  const handleUnitFichaValueChange = (raw: string) => {
    setUnitFichaValue(raw);
    const fichaVal = Math.max(1, Number(raw) || 0);
    const currentFichas = Math.max(1, Number(fichaQuantity) || DEFAULT_FICHAS_PER_PASS);
    if (!raw || Number(raw) < 1) return;
    setPrice(String(currentFichas * fichaVal));
  };

  const handleFichaQtyChange = (raw: string) => {
    setFichaQuantity(raw);
    setFichasTouched(true);
    const fichasNum = Math.max(1, Number(raw) || 0);
    const fichaVal = Math.max(1, Number(unitFichaValue) || DEFAULT_FICHA_VALUE);
    if (!raw || Number(raw) < 1) return;
    setPrice(String(fichasNum * fichaVal));
  };

  const handleTotalPriceChange = (raw: string) => {
    setPrice(raw);
    const totalVal = Number(raw);
    const currentFichas = Math.max(1, Number(fichaQuantity) || DEFAULT_FICHAS_PER_PASS);
    if (!Number.isFinite(totalVal) || totalVal < 1) return;
    setUnitFichaValue(String(Math.max(1, Math.round(totalVal / currentFichas))));
  };

  const createMutation = useMutation({
    mutationFn: createAdminCombo,
    onSuccess: () => {
      setShowAddForm(false);
      resetForm();
      setErrorMsg(null);
      setStatusMsg('Combo agregado correctamente.');
      void refresh();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo crear el combo');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      comboId,
      payload,
    }: {
      comboId: string;
      payload: Parameters<typeof updateAdminCombo>[1];
    }) => updateAdminCombo(comboId, payload),
    onSuccess: () => {
      setShowAddForm(false);
      resetForm();
      setErrorMsg(null);
      setStatusMsg('Combo actualizado correctamente.');
      void refresh();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo actualizar el combo');
    },
  });

  const batchCreateMutation = useMutation({
    mutationFn: async (
      items: Array<{
        name: string;
        price: number;
        passQuantity: number;
        fichaQuantity: number;
        passItems?: Array<{ digitalPassId: string; quantity: number }>;
      }>,
    ) => {
      for (const item of items) {
        await createAdminCombo({
          campaignId,
          ...item,
        });
      }
      return items.length;
    },
    onSuccess: (count) => {
      setShowQuickGenerator(false);
      setErrorMsg(null);
      setStatusMsg(`${count} combos creados correctamente.`);
      void refresh();
    },
    onError: (err) => {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'No se pudieron crear todos los combos rápidos',
      );
      void refresh();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminCombo,
    onSuccess: (res) => {
      setErrorMsg(null);
      setStatusMsg(
        res.deactivated
          ? 'Combo desactivado (tenía órdenes asociadas).'
          : 'Combo eliminado correctamente.',
      );
      void refresh();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo eliminar el combo');
    },
  });

  const toggleQuickCount = (count: number) => {
    setQuickSelectedCounts((prev) =>
      prev.includes(count)
        ? prev.filter((n) => n !== count)
        : [...prev, count].sort((a, b) => a - b),
    );
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const parsedQuickFichaValue = Math.max(1, Number(quickFichaValue) || DEFAULT_FICHA_VALUE);
  const parsedQuickFichasPerPass = Math.max(1, Number(quickFichasPerPass) || DEFAULT_FICHAS_PER_PASS);

  return (
    <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Ticket className="h-4 w-4 text-amber-500" />
          Combos y pases digitales ({combos.length})
        </h2>

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openQuickGenerator}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 active:scale-95 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generar combos rápidos (1:4)
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar combo
            </button>
          </div>
        ) : null}
      </div>

      {errorMsg ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {errorMsg}
        </div>
      ) : null}

      {statusMsg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {statusMsg}
        </div>
      ) : null}

      {/* Generador rápido 1:4 */}
      {showQuickGenerator && canEdit ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-4 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/70 pb-2.5 dark:border-amber-800/70">
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                Generador rápido de combos (relación 1:4)
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Definí el valor por ficha y la cantidad de fichas por pase; marcá los combos que querés crear de una sola vez.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Valor por ficha (CRC)
              </label>
              <NumberStepper
                value={parsedQuickFichaValue}
                onChange={(next) => setQuickFichaValue(String(next))}
                min={500}
                max={100000}
                step={500}
                prefix="₡"
                ariaLabel="Valor por ficha en colones"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Preestablecido en ₡1,000 por ficha (podés ajustarlo de ₡500 en ₡500).
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Fichas por cada pase
              </label>
              <NumberStepper
                value={parsedQuickFichasPerPass}
                onChange={(next) => setQuickFichasPerPass(String(next))}
                min={1}
                max={100}
                step={1}
                ariaLabel="Fichas por cada pase"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Relación estándar: 4 fichas por pase (₡{(parsedQuickFichasPerPass * parsedQuickFichaValue).toLocaleString('es-CR')} por pase).
              </p>
            </div>
          </div>

          {passGroups.length > 0 ? (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Diseño digital (Pase + Ficha) a vincular en todos los combos generados (opcional)
              </span>
              <div className="flex flex-wrap gap-2">
                {passGroups.map((group) => {
                  const selected = isPassGroupSelected(group, quickPassIds);
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() =>
                        setQuickPassIds((prev) => togglePassGroupSelection(group, prev))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-500'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <span>{group.baseName}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {getGroupVariantLabel(group)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Combos predefinidos a crear
              </span>
              <div className="flex items-center gap-2">
                <div className="w-36">
                  <NumberStepper
                    value={customQuickCount}
                    onChange={setCustomQuickCount}
                    min={1}
                    max={100}
                    step={1}
                    size="sm"
                    suffix="pases"
                    ariaLabel="Cantidad personalizada de pases"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomQuickCount}
                  className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar más
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
              {quickAvailableCounts.map((count) => {
                const checked = quickSelectedCounts.includes(count);
                const fichas = count * parsedQuickFichasPerPass;
                const comboPrice = fichas * parsedQuickFichaValue;
                const alreadyExists = combos.some(
                  (c) => c.passQuantity === count || c.name.toUpperCase() === buildComboName(count),
                );
                return (
                  <label
                    key={count}
                    className={`cursor-pointer rounded-xl border p-3 text-xs transition ${
                      checked
                        ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{buildComboName(count)}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleQuickCount(count)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                    </div>
                    <p className="mt-1 text-slate-600">
                      {count} {count === 1 ? 'pase' : 'pases'} · {fichas} fichas
                    </p>
                    <p className="mt-0.5 font-extrabold text-blue-700">{formatCRC(comboPrice)}</p>
                    {alreadyExists ? (
                      <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        Ya existe uno similar
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowQuickGenerator(false)}
              className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-slate-600 active:scale-95 transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={quickSelectedCounts.length === 0 || batchCreateMutation.isPending}
              onClick={() => {
                if (passGroups.length > 0 && quickPassIds.length === 0) {
                  setConfirmNoDesignAction('quick');
                  return;
                }
                const passItems =
                  quickPassIds.length > 0
                    ? quickPassIds.map((digitalPassId) => ({ digitalPassId, quantity: 1 }))
                    : undefined;
                batchCreateMutation.mutate(
                  quickSelectedCounts.map((count) => {
                    const fichas = count * parsedQuickFichasPerPass;
                    return {
                      name: buildComboName(count),
                      passQuantity: count,
                      fichaQuantity: fichas,
                      price: fichas * parsedQuickFichaValue,
                      passItems,
                    };
                  }),
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
            >
              {batchCreateMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : null}
              {batchCreateMutation.isPending
                ? 'Creando combos...'
                : `Crear ${quickSelectedCounts.length} ${
                    quickSelectedCounts.length === 1 ? 'combo' : 'combos'
                  }`}
            </button>
          </div>
        </div>
      ) : null}

      {/* Formulario crear / editar combo */}
      {showAddForm && canEdit ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (passGroups.length > 0 && selectedPassIds.length === 0) {
              setConfirmNoDesignAction('single');
              return;
            }
            const passItemsPayload = selectedPassIds.map((digitalPassId) => ({
              digitalPassId,
              quantity: 1,
            }));

            if (editingComboId) {
              updateMutation.mutate({
                comboId: editingComboId,
                payload: {
                  name: name.trim(),
                  price: Number(price),
                  passQuantity: Number(passQuantity),
                  fichaQuantity: Number(fichaQuantity),
                  badgeLabel: badgeLabel.trim() || null,
                  passItems: passItemsPayload,
                },
              });
              return;
            }

            createMutation.mutate({
              campaignId,
              name: name.trim(),
              price: Number(price),
              passQuantity: Number(passQuantity),
              fichaQuantity: Number(fichaQuantity),
              badgeLabel: badgeLabel.trim() || undefined,
              passItems: passItemsPayload.length > 0 ? passItemsPayload : undefined,
            });
          }}
          className="rounded-xl border bg-slate-50 p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-xs font-bold text-slate-800">
            <span>{editingComboId ? `Editando combo: ${name}` : 'Nuevo combo (relación 1:4)'}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Cantidad de pases
              </label>
              <NumberStepper
                value={Math.max(1, Number(passQuantity) || 1)}
                onChange={(next) => handlePassQtyChange(String(next))}
                min={1}
                max={500}
                step={1}
                ariaLabel="Cantidad de pases"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Fichas de regalo
              </label>
              <NumberStepper
                value={Math.max(1, Number(fichaQuantity) || 1)}
                onChange={(next) => handleFichaQtyChange(String(next))}
                min={1}
                max={5000}
                step={1}
                ariaLabel="Fichas de regalo"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Valor por ficha (CRC)
              </label>
              <NumberStepper
                value={Math.max(1, Number(unitFichaValue) || DEFAULT_FICHA_VALUE)}
                onChange={(next) => handleUnitFichaValueChange(String(next))}
                min={500}
                max={100000}
                step={500}
                prefix="₡"
                ariaLabel="Valor por ficha en colones"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nombre del combo
              </label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameTouched(true);
                }}
                placeholder="Ej. 4 PASES"
                className="h-10 w-full rounded-xl border bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Precio total (CRC)
              </label>
              <NumberStepper
                value={Math.max(1, Number(price) || 500)}
                onChange={(next) => handleTotalPriceChange(String(next))}
                min={500}
                max={10000000}
                step={500}
                prefix="₡"
                ariaLabel="Precio total en colones"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Etiqueta destacada (opcional)
              </label>
              <input
                maxLength={40}
                value={badgeLabel}
                onChange={(e) => setBadgeLabel(e.target.value)}
                placeholder="Ej. Más vendido"
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {passGroups.length > 0 ? (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Diseño digital vinculado (Pase + Ficha, opcional)
              </span>
              <div className="flex flex-wrap gap-2">
                {passGroups.map((group) => {
                  const selected = isPassGroupSelected(group, selectedPassIds);
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() =>
                        setSelectedPassIds((prev) => togglePassGroupSelection(group, prev))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition ${
                        selected
                          ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-500'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <span>{group.baseName}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {getGroupVariantLabel(group)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowAddForm(false);
                resetForm();
              }}
              className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium text-slate-600 active:scale-95 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {isSaving ? 'Guardando...' : editingComboId ? 'Guardar cambios' : 'Guardar combo'}
            </button>
          </div>
        </form>
      ) : null}

      {combos.length === 0 ? (
        <p className="text-sm text-slate-500">Esta campaña no tiene combos activos.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {combos.map((combo) => {
            const isDeletingThis =
              deleteMutation.isPending && deleteMutation.variables === combo.id;
            const hasLinkedPass = Boolean(combo.passItems && combo.passItems.length > 0);
            return (
              <div
                key={combo.id}
                className="rounded-xl border bg-slate-50/70 p-4 space-y-2 text-xs flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{combo.name}</span>
                    <span className="font-extrabold text-blue-700">{formatCRC(combo.price)}</span>
                  </div>
                  <p className="text-slate-600">
                    {combo.passQuantity} {combo.passQuantity === 1 ? 'pase' : 'pases'} ·{' '}
                    {combo.fichaQuantity} fichas de regalo
                  </p>
                  {hasLinkedPass ? (
                    <div className="pt-1 border-t space-y-1">
                      {Array.from(
                        combo.passItems!.reduce((acc, pi) => {
                          const base = extractPassBaseName(pi.digitalPass.name);
                          const current = acc.get(base) ?? { hasPass: false, hasFicha: false };
                          if (pi.digitalPass.kind === 'FICHA') current.hasFicha = true;
                          else current.hasPass = true;
                          acc.set(base, current);
                          return acc;
                        }, new Map<string, { hasPass: boolean; hasFicha: boolean }>()),
                      ).map(([base, flags]) => {
                        const suffix =
                          flags.hasPass && flags.hasFicha
                            ? 'Pase + Ficha'
                            : flags.hasFicha
                              ? 'Solo Ficha'
                              : 'Solo Pase';
                        return (
                          <div
                            key={base}
                            className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium"
                          >
                            Diseño vinculado: {base} ({suffix})
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="pt-1 border-t text-[11px] text-amber-700">
                      Sin pase digital vinculado
                    </div>
                  )}
                </div>

                {canEdit ? (
                  <div className="flex items-center justify-end gap-1 pt-1">
                    <ActionIconButton
                      label={hasLinkedPass ? 'Editar combo' : 'Vincular pase / Editar combo'}
                      tone="blue"
                      onClick={() => openEditForm(combo)}
                    >
                      <Pencil className="h-4 w-4" />
                    </ActionIconButton>
                    <ActionIconButton
                      label="Eliminar o desactivar combo"
                      tone="red"
                      disabled={isDeletingThis}
                      onClick={() => setComboToDelete({ id: combo.id, name: combo.name })}
                    >
                      {isDeletingThis ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </ActionIconButton>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(comboToDelete)}
        title="Eliminar o desactivar combo"
        description={`¿Seguro que querés eliminar o desactivar el combo "${comboToDelete?.name ?? ''}"?`}
        confirmLabel="Eliminar"
        variant="danger"
        isPending={deleteMutation.isPending}
        onCancel={() => setComboToDelete(null)}
        onConfirm={() => {
          if (!comboToDelete) return;
          deleteMutation.mutate(comboToDelete.id, {
            onSettled: () => setComboToDelete(null),
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmNoDesignAction)}
        title={
          confirmNoDesignAction === 'quick'
            ? '¿Crear combos sin diseño digital?'
            : editingComboId
              ? '¿Guardar combo sin diseño digital?'
              : '¿Crear combo sin diseño digital?'
        }
        description="No seleccionaste ningún diseño digital (Pase + Ficha). Los clientes no recibirán pases visuales estampados hasta que vinculés un diseño."
        confirmLabel="Continuar sin diseño"
        cancelLabel="Elegir diseño"
        variant="primary"
        isPending={
          batchCreateMutation.isPending || createMutation.isPending || updateMutation.isPending
        }
        onCancel={() => setConfirmNoDesignAction(null)}
        onConfirm={() => {
          const action = confirmNoDesignAction;
          setConfirmNoDesignAction(null);
          if (action === 'quick') {
            batchCreateMutation.mutate(
              quickSelectedCounts.map((count) => {
                const fichas = count * parsedQuickFichasPerPass;
                return {
                  name: buildComboName(count),
                  passQuantity: count,
                  fichaQuantity: fichas,
                  price: fichas * parsedQuickFichaValue,
                  passItems: undefined,
                };
              }),
            );
            return;
          }
          if (editingComboId) {
            updateMutation.mutate({
              comboId: editingComboId,
              payload: {
                name: name.trim(),
                price: Number(price),
                passQuantity: Number(passQuantity),
                fichaQuantity: Number(fichaQuantity),
                badgeLabel: badgeLabel.trim() || null,
                passItems: [],
              },
            });
            return;
          }
          createMutation.mutate({
            campaignId,
            name: name.trim(),
            price: Number(price),
            passQuantity: Number(passQuantity),
            fichaQuantity: Number(fichaQuantity),
            badgeLabel: badgeLabel.trim() || undefined,
            passItems: undefined,
          });
        }}
      />
    </section>
  );
}
