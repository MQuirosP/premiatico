'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  HelpCircle,
  Loader2,
  Megaphone,
  PauseCircle,
  Plus,
  Settings,
  ShieldCheck,
  Ticket,
  Trash2,
  Trophy,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { CampaignCombosPanel } from '@/components/admin/campaign-combos-panel';
import { CampaignWizard } from '@/components/admin/campaign-wizard';
import { SpotlightTour, type SpotlightStep } from '@/components/admin/spotlight-tour';
import { ActionIconButton } from '@/components/ui/action-icon-button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import {
  completeCampaignTourRequest,
  getAdminMeRequest,
  type AdminUser,
} from '@/services/auth';
import {
  CAMPAIGN_STATUS,
  getCampaignStatusBadge,
  getLegalStatusBadge,
  isCampaignReadOnly,
} from '@/lib/domain-constants';
import {
  closeAdminCampaign,
  createAdminCombo,
  deleteAdminCampaign,
  deleteAdminCombo,
  listAdminCampaigns,
  listAdminPasses,
  pauseAdminCampaign,
  publishAdminCampaign,
  updateAdminCampaign,
} from '@/services/campaigns';
import type { AdminCampaign } from '@/types/campaign';

const CAMPAIGN_TOUR_STEPS: SpotlightStep[] = [
  {
    selector: '[data-tour="new-campaign-btn"]',
    title: 'Creá tu campaña',
    description:
      'Hacé clic aquí para abrir el asistente: definís título, categoría, fecha de cierre/sorteo, cantidad de fichas (2 a 5 dígitos) y la portada.',
  },
  {
    selector: '[data-tour="campaigns-list"]',
    title: 'Controlá estado y aprobación legal',
    description:
      'Cada campaña nace en Borrador. Desde aquí podés aprobar su estado legal, publicarla, pausarla o ver el avance de fichas vendidas en tiempo real.',
  },
  {
    selector: '[data-tour="configure-btn"]',
    title: 'Combos, pases y premios',
    description:
      'Entrá a Configurar para crear los combos de precios, vincular pases digitales y configurar premios mayores o sorteos flash.',
  },
  {
    selector: '[data-tour="draws-btn"]',
    title: 'Evaluá ganadores en Sorteos',
    description:
      'Cuando llegue la fecha del sorteo, usá Sorteos para evaluar el número ganador o correr sorteos aleatorios y notificar al ganador.',
  },
  {
    selector: '[data-tour="tour-help-btn"]',
    title: 'Repetí esta guía cuando querás',
    description:
      'Siempre podés volver a abrir este recorrido guiado desde el botón Ver guía.',
  },
];

export default function AdminCampaignsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<{ id: string; title: string } | null>(
    null,
  );
  const [campaignToClose, setCampaignToClose] = useState<{ id: string; title: string } | null>(
    null,
  );

  const { data: meData } = useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMeRequest,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') {
      setShowForm(true);
    }
    if (params.get('tour') === '1') {
      setTourOpen(true);
    }
  }, []);

  useEffect(() => {
    if (meData?.admin && meData.admin.hasCompletedCampaignTour === false) {
      setTourOpen(true);
    }
  }, [meData?.admin]);

  const finishTour = () => {
    setTourOpen(false);
    if (meData?.admin && !meData.admin.hasCompletedCampaignTour) {
      void completeCampaignTourRequest()
        .then(() => {
          queryClient.setQueryData<{ admin: AdminUser } | undefined>(['admin-me'], (prev) =>
            prev ? { admin: { ...prev.admin, hasCompletedCampaignTour: true } } : prev,
          );
        })
        .catch(() => undefined);
    }
  };
  const [actionError, setActionError] = useState<string | null>(null);
  const [legalCampaignId, setLegalCampaignId] = useState<string | null>(null);
  const [legalRef, setLegalRef] = useState('');
  const [comboCampaignId, setComboCampaignId] = useState<string | null>(null);
  const [comboSavedMsg, setComboSavedMsg] = useState<string | null>(null);

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['admin-campaigns'],
    queryFn: listAdminCampaigns,
  });

  const { data: passes } = useQuery({
    queryKey: ['admin-passes'],
    queryFn: listAdminPasses,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin-campaigns'] });

  const transitionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'publish' | 'pause' | 'close' }) => {
      if (action === 'publish') return publishAdminCampaign(id);
      if (action === 'pause') return pauseAdminCampaign(id);
      return closeAdminCampaign(id);
    },
    onSuccess: () => {
      setActionError(null);
      void refresh();
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado');
    },
  });

  const approveLegalMutation = useMutation({
    mutationFn: ({ id, reference }: { id: string; reference: string }) =>
      updateAdminCampaign(id, {
        legalApprovalStatus: 'APPROVED',
        legalApprovalReference: reference,
      }),
    onSuccess: () => {
      setLegalCampaignId(null);
      setLegalRef('');
      setActionError(null);
      void refresh();
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'Error al registrar autorización');
    },
  });

  const createComboMutation = useMutation({
    mutationFn: createAdminCombo,
    onSuccess: () => {
      setComboSavedMsg('Combo agregado. Podés agregar otro o cerrar.');
      setActionError(null);
      void refresh();
    },
    onError: (err) => {
      setComboSavedMsg(null);
      setActionError(err instanceof ApiError ? err.message : 'Error al crear combo');
    },
  });

  const deleteCampaignMutation = useMutation({
    mutationFn: deleteAdminCampaign,
    onSuccess: () => {
      setActionError(null);
      void refresh();
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'No se pudo eliminar la campaña');
    },
  });

  const deleteComboMutation = useMutation({
    mutationFn: deleteAdminCombo,
    onSuccess: (res) => {
      setComboSavedMsg(
        res.deleted
          ? 'Combo eliminado permanentemente.'
          : 'Combo desactivado (ya tenía pedidos asociados).',
      );
      setActionError(null);
      void refresh();
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : 'No se pudo eliminar el combo');
    },
  });

  const renderActions = (c: AdminCampaign) => {
    const isClosed = isCampaignReadOnly(c.status);
    const isTransitioning =
      transitionMutation.isPending && transitionMutation.variables?.id === c.id;
    const transitionAction = isTransitioning ? transitionMutation.variables?.action : null;
    const isDeletingRow = deleteCampaignMutation.isPending && deleteCampaignMutation.variables === c.id;
    const rowBusy = isTransitioning || isDeletingRow;

    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {!isClosed && c.legalApprovalStatus !== 'APPROVED' && (
          <ActionIconButton
            label="Aprobar autorización legal"
            tone="blue"
            disabled={rowBusy}
            onClick={() => {
              setLegalCampaignId(c.id);
              setLegalRef(c.legalApprovalReference ?? '');
            }}
          >
            <ShieldCheck className="h-4 w-4" />
          </ActionIconButton>
        )}
        {!isClosed && (
          <ActionIconButton
            label="Agregar combo"
            tone="amber"
            disabled={rowBusy}
            onClick={() => setComboCampaignId(c.id)}
          >
            <Ticket className="h-4 w-4" />
          </ActionIconButton>
        )}
      {(c.status === 'DRAFT' || c.status === 'PAUSED' || c.status === 'CLOSED') && (
        <ActionIconButton
          label={
            transitionAction === 'publish'
              ? 'Publicando...'
              : c.status === 'CLOSED'
                ? 'Reabrir ventas'
                : 'Publicar campaña'
          }
          tone="emerald"
          disabled={rowBusy}
          onClick={() => transitionMutation.mutate({ id: c.id, action: 'publish' })}
        >
          {transitionAction === 'publish' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
        </ActionIconButton>
      )}
      {c.status === 'ACTIVE' && (
        <ActionIconButton
          label={transitionAction === 'pause' ? 'Pausando...' : 'Pausar campaña'}
          tone="amber"
          disabled={rowBusy}
          onClick={() => transitionMutation.mutate({ id: c.id, action: 'pause' })}
        >
          {transitionAction === 'pause' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PauseCircle className="h-4 w-4" />
          )}
        </ActionIconButton>
      )}
      {c.status === 'DRAFT' && (
        <ActionIconButton
          label={isDeletingRow ? 'Eliminando...' : 'Eliminar campaña'}
          tone="red"
          disabled={rowBusy}
          onClick={() => setCampaignToDelete({ id: c.id, title: c.title })}
        >
          {isDeletingRow ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </ActionIconButton>
      )}
      {c.status !== 'DRAFT' && !isClosed && (
        <ActionIconButton
          label={transitionAction === 'close' ? 'Cerrando...' : 'Cerrar campaña'}
          tone="red"
          disabled={rowBusy}
          onClick={() => setCampaignToClose({ id: c.id, title: c.title })}
        >
          {transitionAction === 'close' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
        </ActionIconButton>
      )}
      <span data-tour="configure-btn" className="inline-flex">
        <ActionIconButton
          label="Configurar campaña"
          tone="slate"
          href={`/admin/campanas/detalle?id=${encodeURIComponent(c.id)}`}
        >
          <Settings className="h-4 w-4" />
        </ActionIconButton>
      </span>
      <span data-tour="draws-btn" className="inline-flex">
        <ActionIconButton
          label="Centro de sorteos"
          tone="amber"
          href={`/admin/sorteos?campaignId=${encodeURIComponent(c.id)}`}
        >
          <Trophy className="h-4 w-4" />
        </ActionIconButton>
      </span>
    </div>
    );
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Megaphone}
        title="Campañas"
        subtitle="Administrá campañas promocionales, autorización legal y publicación."
        actions={
          <>
            <button
              type="button"
              data-tour="tour-help-btn"
              onClick={() => setTourOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition whitespace-nowrap"
            >
              <HelpCircle className="h-4 w-4 text-blue-600 shrink-0" />
              Ver guía
            </button>
            <button
              type="button"
              data-tour="new-campaign-btn"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 active:scale-95 transition whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              Nueva campaña
            </button>
          </>
        }
      />

      {actionError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      ) : null}

      {showForm ? (
        <CampaignWizard
          onCancelCreate={() => setShowForm(false)}
          onFinishCreate={(campaignId) => {
            setShowForm(false);
            router.push(`/admin/campanas/detalle?id=${encodeURIComponent(campaignId)}`);
          }}
        />
      ) : null}

      <div data-tour="campaigns-list" className="rounded-xl border bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={5} columns={5} hasThumbnail />
        ) : !campaigns || campaigns.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-slate-500">No hay campañas registradas todavía.</p>
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Crear primera campaña
            </button>
          </div>
        ) : (
          <>
            {/* Vista móvil en cards */}
            <div className="divide-y sm:hidden">
              {campaigns.map((c) => {
                const statusBadge = getCampaignStatusBadge(c.status);
                const legalBadge = getLegalStatusBadge(c.legalApprovalStatus);
                return (
                <div key={c.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/campanas/detalle?id=${encodeURIComponent(c.id)}`}
                        className="font-semibold text-slate-900 hover:text-blue-600 transition dark:text-slate-100 dark:hover:text-blue-400"
                      >
                        {c.title}
                      </Link>
                      <div className="text-xs text-slate-500">/{c.slug}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${legalBadge.className}`}
                    >
                      Legal: {legalBadge.label}
                    </span>
                    <span>
                      {c.progress.confirmedFichas}/{c.totalFichas} ({c.progress.soldPercentage}%)
                    </span>
                  </div>
                  <div className="pt-1 flex justify-start">{renderActions(c)}</div>
                </div>
                );
              })}
            </div>

            {/* Vista desktop en tabla */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500 whitespace-nowrap">
                  <tr>
                    <th className="px-4 py-3">Campaña</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Autorización</th>
                    <th className="px-4 py-3">Progreso</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {campaigns.map((c) => {
                    const statusBadge = getCampaignStatusBadge(c.status);
                    const legalBadge = getLegalStatusBadge(c.legalApprovalStatus);
                    return (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {c.coverImageUrl ? (
                            <img
                              src={c.coverImageUrl}
                              alt={c.title}
                              loading="lazy"
                              decoding="async"
                              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                              <Megaphone className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/admin/campanas/detalle?id=${encodeURIComponent(c.id)}`}
                              className="font-semibold text-slate-900 hover:text-blue-600 transition truncate block dark:text-slate-100 dark:hover:text-blue-400"
                            >
                              {c.title}
                            </Link>
                            <div className="text-xs text-slate-500">/{c.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge.className}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${legalBadge.className}`}
                        >
                          {legalBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {c.progress.confirmedFichas}/{c.totalFichas} ({c.progress.soldPercentage}%)
                      </td>
                      <td className="px-4 py-3 text-right">{renderActions(c)}</td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {legalCampaignId ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              approveLegalMutation.mutate({ id: legalCampaignId, reference: legalRef });
            }}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Registrar autorización legal
            </h2>
            <input
              required
              value={legalRef}
              onChange={(e) => setLegalRef(e.target.value)}
              placeholder="Número de oficio / resolución (ej. MEIC-DAC-2026-001)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLegalCampaignId(null)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={approveLegalMutation.isPending}
                className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                Marcar APPROVED
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(campaignToDelete)}
        title="Eliminar campaña en borrador"
        description={`¿Seguro que querés eliminar la campaña "${campaignToDelete?.title ?? ''}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar campaña"
        variant="danger"
        isPending={deleteCampaignMutation.isPending}
        onCancel={() => setCampaignToDelete(null)}
        onConfirm={() => {
          if (!campaignToDelete) return;
          deleteCampaignMutation.mutate(campaignToDelete.id, {
            onSettled: () => setCampaignToDelete(null),
          });
        }}
      />

      <ConfirmDialog
        open={Boolean(campaignToClose)}
        title="Cerrar ventas de campaña"
        description={`¿Seguro que querés cerrar las ventas de "${campaignToClose?.title ?? ''}"? Los clientes ya no podrán comprar fichas nuevas.`}
        confirmLabel="Cerrar campaña"
        variant="danger"
        isPending={transitionMutation.isPending}
        onCancel={() => setCampaignToClose(null)}
        onConfirm={() => {
          if (!campaignToClose) return;
          transitionMutation.mutate(
            { id: campaignToClose.id, action: 'close' },
            { onSettled: () => setCampaignToClose(null) },
          );
        }}
      />

      <CampaignCombosPanel
        campaign={campaigns?.find((item) => item.id === comboCampaignId)}
        passes={passes}
        savedMsg={comboSavedMsg}
        isCreating={createComboMutation.isPending}
        isDeleting={deleteComboMutation.isPending}
        onCreateCombo={(payload) => createComboMutation.mutate(payload)}
        onDeleteCombo={(comboId) => deleteComboMutation.mutate(comboId)}
        onClose={() => {
          setComboCampaignId(null);
          setComboSavedMsg(null);
        }}
      />

      <SpotlightTour
        open={tourOpen}
        steps={CAMPAIGN_TOUR_STEPS}
        onFinish={finishTour}
        onSkip={finishTour}
      />
    </div>
  );
}
