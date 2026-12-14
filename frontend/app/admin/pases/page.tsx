'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Eye, Loader2, Plus, Sparkles, Ticket, Trash2, Wand2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { PassAiGeneratorPanel } from '@/components/admin/pass-ai-generator-panel';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ViewModeToggle, usePersistedViewMode } from '@/components/ui/view-mode-toggle';
import { API_BASE_URL, ApiError, getAdminSessionToken } from '@/lib/api';
import {
  getGroupVariantLabel,
  groupDigitalPasses,
  type PassDesignGroup,
} from '@/lib/pass-groups';
import {
  deleteAdminPass,
  getAdminPassPreviewUrl,
  listAdminPasses,
  uploadAdminPass,
} from '@/services/campaigns';
import type { DigitalPass } from '@/types/campaign';

interface PreviewItem {
  label: 'Sticker de Pase' | 'Sticker de Ficha';
  url: string;
  isPdf: boolean;
  revokeOnClose: boolean;
}

interface DesignPreviewModalState {
  title: string;
  mode: 'original' | 'stamped';
  items: PreviewItem[];
}

export default function AdminPassesPage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showAiGenerator, setShowAiGenerator] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [passFile, setPassFile] = useState<File | null>(null);
  const [fichaFile, setFichaFile] = useState<File | null>(null);
  const [groupToDelete, setGroupToDelete] = useState<PassDesignGroup | null>(null);
  const [previewModal, setPreviewModal] = useState<DesignPreviewModalState | null>(null);
  const [viewMode, setViewMode] = usePersistedViewMode('premiatico-pases-view', 'list');
  const [loadingGroupAction, setLoadingGroupAction] = useState<{
    key: string;
    mode: 'original' | 'stamped';
  } | null>(null);

  const { data: passes, isLoading } = useQuery({
    queryKey: ['admin-passes'],
    queryFn: listAdminPasses,
  });

  const designGroups = useMemo(() => groupDigitalPasses(passes), [passes]);

  const closePreviewModal = () => {
    if (previewModal) {
      for (const item of previewModal.items) {
        if (item.revokeOnClose) {
          URL.revokeObjectURL(item.url);
        }
      }
    }
    setPreviewModal(null);
  };

  useEffect(() => {
    if (!previewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreviewModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewModal]);

  const uploadMutation = useMutation({
    mutationFn: async (input: {
      name: string;
      description: string;
      passFile: File | null;
      fichaFile: File | null;
    }) => {
      const trimmedName = input.name.trim();
      const trimmedDesc = input.description.trim();
      const hasBoth = Boolean(input.passFile && input.fichaFile);

      if (input.passFile) {
        await uploadAdminPass({
          name: hasBoth ? `${trimmedName} (Pase)` : trimmedName,
          description: trimmedDesc,
          kind: 'PASS',
          file: input.passFile,
        });
      }
      if (input.fichaFile) {
        await uploadAdminPass({
          name: hasBoth ? `${trimmedName} (Ficha)` : trimmedName,
          description: trimmedDesc,
          kind: 'FICHA',
          file: input.fichaFile,
        });
      }
      return hasBoth ? 2 : 1;
    },
    onSuccess: (count) => {
      setShowForm(false);
      setName('');
      setDescription('');
      setPassFile(null);
      setFichaFile(null);
      setFeedback(
        count === 2
          ? 'Diseño completo (Pase + Ficha) guardado correctamente.'
          : 'Plantilla guardada correctamente.',
      );
      void queryClient.invalidateQueries({ queryKey: ['admin-passes'] });
    },
    onError: (err) => {
      setFeedback(err instanceof ApiError ? err.message : 'Error al subir la plantilla');
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: async (passIds: string[]) => {
      let deletedCount = 0;
      let deactivatedCount = 0;
      for (const id of passIds) {
        const res = await deleteAdminPass(id);
        if (res.deleted) deletedCount += 1;
        else deactivatedCount += 1;
      }
      return { deletedCount, deactivatedCount };
    },
    onSuccess: ({ deletedCount, deactivatedCount }) => {
      if (deactivatedCount > 0 && deletedCount === 0) {
        setFeedback('Diseño desactivado (ya estaba asignado a un combo).');
      } else if (deactivatedCount > 0) {
        setFeedback('Diseño eliminado/desactivado correctamente.');
      } else {
        setFeedback('Diseño eliminado permanentemente.');
      }
      void queryClient.invalidateQueries({ queryKey: ['admin-passes'] });
    },
    onError: (err) => {
      setFeedback(err instanceof ApiError ? err.message : 'No se pudo eliminar el diseño');
    },
  });

  const handleViewDesign = async (group: PassDesignGroup) => {
    setLoadingGroupAction({ key: group.key, mode: 'original' });
    try {
      const entries: Array<{ pass: DigitalPass; label: PreviewItem['label'] }> = [];
      if (group.pass) entries.push({ pass: group.pass, label: 'Sticker de Pase' });
      if (group.ficha) entries.push({ pass: group.ficha, label: 'Sticker de Ficha' });

      const items: PreviewItem[] = await Promise.all(
        entries.map(async ({ pass, label }) => {
          const preview = await getAdminPassPreviewUrl(pass.id);
          return {
            label,
            url: preview.url,
            isPdf: pass.mimeType === 'application/pdf',
            revokeOnClose: false,
          };
        }),
      );

      setPreviewModal({
        title: group.baseName,
        mode: 'original',
        items,
      });
    } catch (err) {
      setFeedback(
        err instanceof ApiError ? err.message : 'No se pudo cargar la vista previa del diseño',
      );
    } finally {
      setLoadingGroupAction(null);
    }
  };

  const handleTestStamped = async (group: PassDesignGroup) => {
    setLoadingGroupAction({ key: group.key, mode: 'stamped' });
    try {
      const token = getAdminSessionToken();
      const entries: Array<{ pass: DigitalPass; label: PreviewItem['label']; sample: string }> = [];
      if (group.pass && group.pass.mimeType.startsWith('image/')) {
        entries.push({ pass: group.pass, label: 'Sticker de Pase', sample: 'PRM-A1B2C3D4' });
      }
      if (group.ficha && group.ficha.mimeType.startsWith('image/')) {
        entries.push({ pass: group.ficha, label: 'Sticker de Ficha', sample: '12345' });
      }

      const items: PreviewItem[] = await Promise.all(
        entries.map(async ({ pass, label, sample }) => {
          const response = await fetch(
            `${API_BASE_URL}/admin/passes/${encodeURIComponent(
              pass.id,
            )}/preview-stamped?number=${encodeURIComponent(sample)}`,
            {
              credentials: 'include',
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            },
          );
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const blob = await response.blob();
          return {
            label,
            url: URL.createObjectURL(blob),
            isPdf: false,
            revokeOnClose: true,
          };
        }),
      );

      setPreviewModal({
        title: group.baseName,
        mode: 'stamped',
        items,
      });
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? `No se pudo generar el estampado de prueba (${err.message})`
          : 'No se pudo generar el estampado de prueba',
      );
    } finally {
      setLoadingGroupAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Ticket}
        title="Pases y Fichas"
        subtitle="Diseños fusionados (Pase + Ficha) asignables a los combos de cada campaña."
        actions={
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setShowAiGenerator((v) => !v);
                setShowForm(false);
              }}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-700 whitespace-nowrap"
            >
              <Wand2 className="h-4 w-4 shrink-0" />
              Generar con IA
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => !v);
                setShowAiGenerator(false);
              }}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              Nueva plantilla
            </button>
          </div>
        }
      />

      {showAiGenerator ? (
        <PassAiGeneratorPanel
          onClose={() => setShowAiGenerator(false)}
          onSaved={(msg) => setFeedback(msg)}
        />
      ) : null}

      {showForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!passFile && !fichaFile) return;
            uploadMutation.mutate({ name, description, passFile, fichaFile });
          }}
          className="rounded-xl border bg-white p-6 shadow-sm space-y-4"
        >
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Subir diseño (Pase y Ficha en un solo paso)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Podés subir ambos archivos juntos (Pase + Ficha) bajo el mismo nombre, o solo uno de los dos.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nombre del diseño
              </label>
              <input
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Ruta Extrema 4×4"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Descripción
              </label>
              <input
                required
                minLength={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Fondo exclusivo para campaña de verano"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sticker de Pase (PASS — JPG, PNG, WEBP o PDF)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setPassFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Sticker de Ficha (FICHA — JPG, PNG, WEBP o PDF)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setFichaFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-amber-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-amber-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border px-4 py-2 text-xs font-medium text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={(!passFile && !fichaFile) || uploadMutation.isPending}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {uploadMutation.isPending ? 'Subiendo...' : 'Guardar diseño'}
            </button>
          </div>
        </form>
      ) : null}

      {feedback ? (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
          {feedback}
        </div>
      ) : null}

      {isLoading ? (
        <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
          <TableSkeleton rows={4} columns={3} />
        </div>
      ) : designGroups.length === 0 ? (
        <div className="rounded-xl border bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
          <Ticket className="h-8 w-8 mx-auto mb-2 text-slate-400" />
          No hay plantillas de pases ni fichas registradas aún.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {designGroups.length} {designGroups.length === 1 ? 'diseño' : 'diseños'}
            </span>
            <ViewModeToggle value={viewMode} onChange={setViewMode} />
          </div>

          {viewMode === 'list' ? (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
              {designGroups.map((group) => {
                const variantLabel = getGroupVariantLabel(group);
                const hasBoth = Boolean(group.pass && group.ficha);
                const hasStampableImage = Boolean(
                  (group.pass && group.pass.mimeType.startsWith('image/')) ||
                    (group.ficha && group.ficha.mimeType.startsWith('image/')),
                );
                const isViewingThis =
                  loadingGroupAction?.key === group.key && loadingGroupAction.mode === 'original';
                const isStampingThis =
                  loadingGroupAction?.key === group.key && loadingGroupAction.mode === 'stamped';
                const isDeletingThis =
                  deleteGroupMutation.isPending &&
                  deleteGroupMutation.variables?.some((id) => group.passIds.includes(id));
                const rowBusy = isViewingThis || isStampingThis || isDeletingThis;

                return (
                  <div
                    key={group.key}
                    className="px-3.5 py-2.5 sm:px-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-xs sm:text-sm truncate">
                          {group.baseName}
                        </h3>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            hasBoth
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : group.ficha
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          }`}
                        >
                          {variantLabel}
                        </span>
                      </div>
                      <p className="hidden sm:block text-xs text-slate-600 dark:text-slate-300 truncate">
                        {group.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => void handleViewDesign(group)}
                        className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60 active:scale-95 transition dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200 dark:hover:bg-blue-900/60"
                      >
                        {isViewingThis ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Eye className="h-3 w-3" />
                        )}
                        {isViewingThis ? 'Cargando...' : 'Ver'}
                      </button>

                      {hasStampableImage ? (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => void handleTestStamped(group)}
                          className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700 hover:bg-purple-100 disabled:opacity-60 active:scale-95 transition dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-200 dark:hover:bg-purple-900/60"
                        >
                          {isStampingThis ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                          {isStampingThis ? 'Estampando...' : 'Probar'}
                        </button>
                      ) : null}

                      <button
                        type="button"
                        title="Eliminar diseño"
                        aria-label={`Eliminar ${group.baseName}`}
                        disabled={rowBusy}
                        onClick={() => setGroupToDelete(group)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 active:scale-95 transition dark:hover:bg-red-950/50 dark:hover:text-red-400"
                      >
                        {isDeletingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {designGroups.map((group) => {
                const variantLabel = getGroupVariantLabel(group);
                const hasBoth = Boolean(group.pass && group.ficha);
                const hasStampableImage = Boolean(
                  (group.pass && group.pass.mimeType.startsWith('image/')) ||
                    (group.ficha && group.ficha.mimeType.startsWith('image/')),
                );
                const isViewingThis =
                  loadingGroupAction?.key === group.key && loadingGroupAction.mode === 'original';
                const isStampingThis =
                  loadingGroupAction?.key === group.key && loadingGroupAction.mode === 'stamped';
                const isDeletingThis =
                  deleteGroupMutation.isPending &&
                  deleteGroupMutation.variables?.some((id) => group.passIds.includes(id));
                const cardBusy = isViewingThis || isStampingThis || isDeletingThis;

                return (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between gap-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1.5">
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm leading-snug break-words">
                            {group.baseName}
                          </h3>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              hasBoth
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : group.ficha
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                            }`}
                          >
                            {variantLabel}
                          </span>
                        </div>

                        <button
                          type="button"
                          title="Eliminar diseño"
                          aria-label={`Eliminar ${group.baseName}`}
                          disabled={cardBusy}
                          onClick={() => setGroupToDelete(group)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 active:scale-95 transition dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                          {isDeletingThis ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {group.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        disabled={cardBusy}
                        onClick={() => void handleViewDesign(group)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-60 active:scale-95 transition dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200 dark:hover:bg-blue-900/60"
                      >
                        {isViewingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        {isViewingThis ? 'Cargando...' : 'Ver diseño'}
                      </button>

                      {hasStampableImage ? (
                        <button
                          type="button"
                          disabled={cardBusy}
                          onClick={() => void handleTestStamped(group)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100 disabled:opacity-60 active:scale-95 transition dark:border-purple-800 dark:bg-purple-950/50 dark:text-purple-200 dark:hover:bg-purple-900/60"
                        >
                          {isStampingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {isStampingThis ? 'Estampando...' : 'Probar estampado'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Visor modal comparativo (Pase + Ficha lado a lado) */}
      {previewModal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={closePreviewModal}
          role="dialog"
          aria-modal="true"
          aria-label={`Vista previa de ${previewModal.title}`}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {previewModal.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {previewModal.mode === 'stamped'
                    ? 'Estampado de prueba (código PRM-A1B2C3D4 y ficha 12345)'
                    : 'Plantillas originales'}
                </p>
              </div>
              <button
                type="button"
                onClick={closePreviewModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
                aria-label="Cerrar vista previa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              <div
                className={`grid gap-4 ${
                  previewModal.items.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1 max-w-md mx-auto'
                }`}
              >
                {previewModal.items.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2.5 dark:border-slate-700 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {item.label}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Abrir aparte
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {item.isPdf ? (
                      <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-600 dark:border-slate-600 dark:text-slate-300">
                        Archivo PDF. Usá <strong>Abrir aparte</strong> para visualizarlo.
                      </div>
                    ) : (
                      <div className="flex items-center justify-center rounded-lg bg-slate-900/5 dark:bg-slate-950/60 p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.url}
                          alt={`${previewModal.title} - ${item.label}`}
                          className="max-h-72 w-auto rounded-lg object-contain"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={closePreviewModal}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(groupToDelete)}
        title="Eliminar diseño"
        description={`¿Seguro que querés eliminar "${groupToDelete?.baseName ?? ''}" (${
          groupToDelete ? getGroupVariantLabel(groupToDelete) : ''
        })? Si ya está asignado a un combo, se desactivará sin afectar órdenes previas.`}
        confirmLabel="Eliminar"
        variant="danger"
        isPending={deleteGroupMutation.isPending}
        onCancel={() => setGroupToDelete(null)}
        onConfirm={() => {
          if (!groupToDelete) return;
          deleteGroupMutation.mutate(groupToDelete.passIds, {
            onSettled: () => setGroupToDelete(null),
          });
        }}
      />
    </div>
  );
}
