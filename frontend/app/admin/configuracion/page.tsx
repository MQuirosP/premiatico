'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Save,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AdminUsersPanel } from '@/components/admin/admin-users-panel';
import { ChangePasswordCard } from '@/components/admin/change-password-card';
import { useTheme } from '@/components/theme-provider';
import { FacebookIcon, InstagramIcon } from '@/components/ui/brand-icons';
import { FormSkeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { PUBLIC_ACCENT_THEMES, getPublicAccentTheme } from '@/lib/public-accent';
import type { ThemePreference } from '@/lib/theme';
import {
  getAdminMeRequest,
  updateAdminThemePreferenceRequest,
  type AdminUser,
} from '@/services/auth';
import {
  getAdminPaymentSettingsRequest,
  getAdminSiteSettingsRequest,
  updateAdminPaymentSettingsRequest,
  updateAdminSiteSettingsRequest,
  type PublicAccentTheme,
} from '@/services/settings';

type SettingsTabId =
  | 'apariencia'
  | 'web'
  | 'legal'
  | 'pagos'
  | 'redes'
  | 'seguridad';

const SETTINGS_TABS: Array<{
  id: SettingsTabId;
  label: string;
  icon: typeof Palette;
}> = [
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'web', label: 'Web Pública', icon: Globe },
  { id: 'legal', label: 'Empresa y Legal', icon: Building2 },
  { id: 'pagos', label: 'Pagos SINPE', icon: Smartphone },
  { id: 'redes', label: 'Redes y Soporte', icon: Share2 },
  { id: 'seguridad', label: 'Seguridad y Equipo', icon: ShieldCheck },
];

const VALID_TABS = new Set<SettingsTabId>(SETTINGS_TABS.map((t) => t.id));

function formatSinpePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  }
  return phone || '8888-7777';
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  description: string;
  icon: typeof Sun;
}> = [
  {
    value: 'light',
    label: 'Claro',
    description: 'Fondo luminoso ideal para ambientes con mucha luz.',
    icon: Sun,
  },
  {
    value: 'dark',
    label: 'Oscuro',
    description: 'Reduce el brillo y descansa la vista en poca luz.',
    icon: Moon,
  },
  {
    value: 'system',
    label: 'Sistema / Navegador',
    description: 'Sigue automáticamente la preferencia de tu dispositivo.',
    icon: Monitor,
  },
];

function ConfiguracionContent() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme, resolvedTheme, setTheme } = useTheme();

  const rawTab = searchParams.get('tab');
  const activeTab: SettingsTabId =
    rawTab && VALID_TABS.has(rawTab as SettingsTabId) ? (rawTab as SettingsTabId) : 'apariencia';

  useEffect(() => {
    if (rawTab === 'catalogo') {
      router.replace('/admin/categorias');
    }
  }, [rawTab, router]);

  const [sinpePhone, setSinpePhone] = useState('');
  const [sinpeHolderName, setSinpeHolderName] = useState('');
  const [sinpeBankName, setSinpeBankName] = useState('');
  const [sinpeInstructions, setSinpeInstructions] = useState('');
  const [sinpeDetailNotice, setSinpeDetailNotice] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [publicHeroTitle, setPublicHeroTitle] = useState('');
  const [publicHeroSubtitle, setPublicHeroSubtitle] = useState('');
  const [publicAccentTheme, setPublicAccentTheme] = useState<PublicAccentTheme>('cobalt');
  const [publicShowHeroPass, setPublicShowHeroPass] = useState(true);
  const [publicHeroPassGlow, setPublicHeroPassGlow] = useState(true);
  const [publicShowHowItWorks, setPublicShowHowItWorks] = useState(true);
  const [companyBrandName, setCompanyBrandName] = useState('Premiático');
  const [companyLegalName, setCompanyLegalName] = useState('');
  const [companyLegalId, setCompanyLegalId] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [companyEmail, setCompanyEmail] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'web' | 'seller'>('web');

  const { data: meData } = useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMeRequest,
  });
  const isSuperAdmin = meData?.admin.role === 'SUPER_ADMIN';
  const isSeller = meData?.admin.role === 'SELLER';
  const visibleTabs = isSeller
    ? SETTINGS_TABS.filter((t) => t.id === 'apariencia' || t.id === 'seguridad').map((t) =>
        t.id === 'seguridad' ? { ...t, label: 'Seguridad' } : t,
      )
    : SETTINGS_TABS;
  const effectiveActiveTab: SettingsTabId =
    isSeller && activeTab !== 'apariencia' && activeTab !== 'seguridad' ? 'apariencia' : activeTab;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-payment-settings'],
    queryFn: getAdminPaymentSettingsRequest,
    enabled: Boolean(meData) && !isSeller,
  });

  const { data: siteData, isLoading: isSiteLoading } = useQuery({
    queryKey: ['admin-site-settings'],
    queryFn: getAdminSiteSettingsRequest,
    enabled: Boolean(meData) && !isSeller,
  });

  useEffect(() => {
    if (!data) return;
    setSinpePhone(data.sinpePhone);
    setSinpeHolderName(data.sinpeHolderName);
    setSinpeBankName(data.sinpeBankName ?? '');
    setSinpeInstructions(data.sinpeInstructions);
    setSinpeDetailNotice(data.sinpeDetailNotice ?? '');
  }, [data]);

  useEffect(() => {
    if (!siteData) return;
    setFacebookUrl(siteData.facebookUrl ?? '');
    setInstagramUrl(siteData.instagramUrl ?? '');
    setPublicHeroTitle(siteData.publicHeroTitle ?? '');
    setPublicHeroSubtitle(siteData.publicHeroSubtitle ?? '');
    setPublicAccentTheme(siteData.publicAccentTheme ?? 'cobalt');
    setPublicShowHeroPass(siteData.publicShowHeroPass ?? true);
    setPublicHeroPassGlow(siteData.publicHeroPassGlow ?? true);
    setPublicShowHowItWorks(siteData.publicShowHowItWorks ?? true);
    setCompanyBrandName(siteData.companyBrandName ?? 'Premiático');
    setCompanyLegalName(siteData.companyLegalName ?? '');
    setCompanyLegalId(siteData.companyLegalId ?? '');
    setCompanyAddress(siteData.companyAddress ?? '');
    setCompanyEmail(siteData.companyEmail ?? '');
    setCompanyWebsite(siteData.companyWebsite ?? '');
  }, [siteData]);

  const savePaymentMutation = useMutation({
    mutationFn: async (vars: {
      successText: string;
      payload: Parameters<typeof updateAdminPaymentSettingsRequest>[0];
    }) => {
      const updated = await updateAdminPaymentSettingsRequest(vars.payload);
      return { updated, successText: vars.successText };
    },
    onSuccess: ({ updated, successText }) => {
      setSavedMsg(successText);
      setErrorMsg(null);
      queryClient.setQueryData(['admin-payment-settings'], updated);
      void queryClient.invalidateQueries({ queryKey: ['public-support-info'] });
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('premiatico-site-settings');
        channel.postMessage({ type: 'settings-updated' });
        channel.close();
      }
    },
    onError: (err) => {
      setSavedMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo guardar la configuración SINPE');
    },
  });

  const saveSiteMutation = useMutation({
    mutationFn: async (vars: {
      successText: string;
      payload: Parameters<typeof updateAdminSiteSettingsRequest>[0];
    }) => {
      const updated = await updateAdminSiteSettingsRequest(vars.payload);
      return { updated, successText: vars.successText };
    },
    onSuccess: ({ updated, successText }) => {
      setSavedMsg(successText);
      setErrorMsg(null);
      queryClient.setQueryData(['admin-site-settings'], updated);
      void queryClient.invalidateQueries({ queryKey: ['public-support-info'] });
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('premiatico-site-settings');
        channel.postMessage({ type: 'settings-updated' });
        channel.close();
      }
    },
    onError: (err) => {
      setSavedMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo guardar la configuración del sitio');
    },
  });

  function selectTab(tab: SettingsTabId) {
    setSavedMsg(null);
    setErrorMsg(null);
    router.replace(`/admin/configuracion?tab=${tab}`, { scroll: false });
  }

  function buildPaymentPayload() {
    return {
      sinpePhone,
      sinpeHolderName,
      sinpeBankName: sinpeBankName.trim() || null,
      sinpeInstructions,
      sinpeDetailNotice: sinpeDetailNotice.trim() || null,
    };
  }

  function buildSitePayload() {
    return {
      facebookUrl: facebookUrl.trim() || null,
      instagramUrl: instagramUrl.trim() || null,
      publicHeroTitle: publicHeroTitle.trim() || null,
      publicHeroSubtitle: publicHeroSubtitle.trim() || null,
      publicAccentTheme,
      publicShowHeroPass,
      publicHeroPassGlow,
      publicShowHowItWorks,
      companyBrandName: companyBrandName.trim() || null,
      companyLegalName: companyLegalName.trim() || null,
      companyLegalId: companyLegalId.trim() || null,
      companyAddress: companyAddress.trim() || null,
      companyEmail: companyEmail.trim() || null,
      companyWebsite: companyWebsite.trim() || null,
    };
  }

  if (isLoading || isSiteLoading) {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          icon={Settings}
          title="Configuración"
          subtitle="Cargando preferencias del panel y sitio público..."
        />
        <FormSkeleton />
      </div>
    );
  }

  const readOnlyNotice = !isSuperAdmin ? (
    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
      <Lock className="h-4 w-4 shrink-0 text-amber-600" />
      Solo un usuario con rol Super Admin puede modificar estos ajustes. Estás en modo lectura.
    </div>
  ) : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Settings}
        title="Configuración"
        subtitle={
          isSeller
            ? 'Ajustá la apariencia visual y la seguridad de tu cuenta.'
            : 'Administrá la apariencia, pagos SINPE, redes sociales, catálogo de campañas, seguridad y equipo.'
        }
      />

      {/* Category tabs */}
      <nav
        aria-label="Categorías de configuración"
        className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveActiveTab === tab.id;
          const displayLabel =
            tab.id === 'seguridad' && !isSuperAdmin ? 'Seguridad' : tab.label;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{displayLabel}</span>
            </button>
          );
        })}
      </nav>

      {savedMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedMsg}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      ) : null}

      {/* TAB 1: Apariencia */}
      {effectiveActiveTab === 'apariencia' ? (
        <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Apariencia del sitio</h2>
              <p className="text-xs text-slate-500">
                Elegí el tema visual para todo Premiático (Panel administrativo y portal público) en este navegador.
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              Activo: {resolvedTheme === 'dark' ? 'Oscuro' : 'Claro'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const selected = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setTheme(opt.value);
                    queryClient.setQueryData<{ admin: AdminUser } | undefined>(
                      ['admin-me'],
                      (prev) =>
                        prev ? { admin: { ...prev.admin, themePreference: opt.value } } : prev,
                    );
                    void updateAdminThemePreferenceRequest(opt.value).catch(() => {});
                  }}
                  aria-pressed={selected}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    selected
                      ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20 dark:border-blue-500 dark:bg-blue-950/50'
                      : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:border-blue-700 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">{opt.label}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{opt.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* TAB 2: Pagos SINPE */}
      {!isSeller && effectiveActiveTab === 'pagos' ? (
        <div className="space-y-4">
          {readOnlyNotice}
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isSuperAdmin) return;
                setSavedMsg(null);
                savePaymentMutation.mutate({
                  successText: 'Configuración de SINPE Móvil guardada correctamente.',
                  payload: buildPaymentPayload(),
                });
              }}
              className="rounded-2xl border bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2.5 border-b pb-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">Datos del receptor SINPE Móvil</h2>
                  <p className="text-xs text-slate-500">
                    Se aplicarán automáticamente a todos los nuevos pedidos y al número de soporte WhatsApp.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Teléfono SINPE receptor (8 dígitos) *
                  </label>
                  <input
                    required
                    disabled={!isSuperAdmin}
                    value={sinpePhone}
                    onChange={(e) => setSinpePhone(e.target.value)}
                    placeholder="72896439"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Banco / Entidad (opcional)
                  </label>
                  <input
                    disabled={!isSuperAdmin}
                    value={sinpeBankName}
                    onChange={(e) => setSinpeBankName(e.target.value)}
                    placeholder="Ej. BAC Credomatic / BCR"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del titular *
                </label>
                <input
                  required
                  disabled={!isSuperAdmin}
                  value={sinpeHolderName}
                  onChange={(e) => setSinpeHolderName(e.target.value)}
                  placeholder="Ej. Premiático Costa Rica"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Instrucciones generales para el comprador *
                </label>
                <textarea
                  required
                  disabled={!isSuperAdmin}
                  rows={4}
                  value={sinpeInstructions}
                  onChange={(e) => setSinpeInstructions(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm leading-relaxed focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nota importante de detalle (alerta destacada)
                </label>
                <input
                  disabled={!isSuperAdmin}
                  value={sinpeDetailNotice}
                  onChange={(e) => setSinpeDetailNotice(e.target.value)}
                  placeholder="Colocá tu referencia de pedido en el detalle de la transferencia."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <span className="text-xs text-slate-400">
                  {data?.updatedAt
                    ? `Última actualización: ${new Date(data.updatedAt).toLocaleString('es-CR')}`
                    : 'Usando valores por defecto'}
                </span>
                {isSuperAdmin ? (
                  <button
                    type="submit"
                    disabled={savePaymentMutation.isPending}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 transition"
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    {savePaymentMutation.isPending ? 'Guardando...' : 'Guardar pagos SINPE'}
                  </button>
                ) : null}
              </div>
            </form>

            {/* Live Checkout Preview */}
            <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    Vista previa en vivo
                  </p>
                  <h2 className="text-base font-bold text-slate-900">Así lo verá el comprador</h2>
                </div>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('web')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      previewMode === 'web'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Checkout Web
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('seller')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      previewMode === 'seller'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    QR / Vendedor
                  </button>
                </div>
              </div>

              {previewMode === 'web' ? (
                <>
                  <p className="text-xs text-slate-600">
                    {sinpeInstructions || 'Instrucciones de pago...'}
                  </p>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Titular de la cuenta
                        </p>
                        <p className="text-sm font-bold text-slate-900">
                          {sinpeHolderName || 'Nombre del titular'}
                        </p>
                        {sinpeBankName ? (
                          <p className="text-xs text-slate-500">{sinpeBankName}</p>
                        ) : null}
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          SINPE Móvil receptor
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-base font-extrabold text-slate-900">
                            {formatSinpePhone(sinpePhone)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded border bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            <Copy className="h-3 w-3" />
                            Copiar
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-2.5 border-t border-slate-200 pt-3 sm:grid-cols-2">
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Monto exacto
                          </p>
                          <p className="text-sm font-extrabold text-slate-900">₡4 000</p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          <Copy className="h-2.5 w-2.5" />
                          Copiar
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Detalle / Referencia
                          </p>
                          <p className="font-mono text-xs font-extrabold text-blue-700">
                            PRM-A1B2C3D4
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          <Copy className="h-2.5 w-2.5" />
                          Copiar
                        </span>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    {sinpeInstructions || 'Instrucciones de pago...'}
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Teléfono destino
                      </p>
                      <p className="font-mono text-sm font-extrabold text-slate-900">
                        {formatSinpePhone(sinpePhone)}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {sinpeHolderName || 'Titular'}
                      </p>
                      {sinpeBankName ? (
                        <p className="text-[10px] text-slate-400 truncate">{sinpeBankName}</p>
                      ) : null}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Monto exacto
                      </p>
                      <p className="text-sm font-extrabold text-slate-900">₡4 000</p>
                    </div>
                    <div className="rounded-xl border border-blue-200 bg-blue-50/50 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-blue-600">
                        Documento del pase
                      </p>
                      <p className="font-mono text-xs font-extrabold text-blue-700">
                        PRM-A1B2C3D4
                      </p>
                    </div>
                  </div>
                </>
              )}

              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <p>
                  <strong>Importante:</strong>{' '}
                  {sinpeDetailNotice || 'Colocá tu referencia de pedido en el detalle de la transferencia.'}{' '}
                  Usá el código <strong className="font-mono">PRM-A1B2C3D4</strong>.
                </p>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB 3: Redes y Soporte */}
      {!isSeller && effectiveActiveTab === 'redes' ? (
        <div className="space-y-4">
          {readOnlyNotice}
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isSuperAdmin) return;
                setSavedMsg(null);
                saveSiteMutation.mutate({
                  successText: 'Redes sociales y canales públicos guardados correctamente.',
                  payload: buildSitePayload(),
                });
              }}
              className="rounded-2xl border bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2.5 border-b pb-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Share2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">Redes sociales y soporte</h2>
                  <p className="text-xs text-slate-500">
                    Se muestran en el overlay de espera (&ldquo;En breve la nueva campaña&rdquo;) y en el pie de página.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Perfil de Facebook (opcional)
                </label>
                <input
                  type="url"
                  disabled={!isSuperAdmin}
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/premiatico"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Perfil de Instagram (opcional)
                </label>
                <input
                  type="url"
                  disabled={!isSuperAdmin}
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/premiatico"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-800">WhatsApp de soporte:</span>{' '}
                  <span className="font-mono font-bold whitespace-nowrap">{formatSinpePhone(sinpePhone)}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Usa automáticamente el teléfono SINPE configurado en la pestaña Pagos SINPE.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectTab('pagos')}
                  className="self-start sm:self-auto shrink-0 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 active:scale-95 transition dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                >
                  Cambiar
                </button>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <span className="text-xs text-slate-400">
                  {siteData?.updatedAt
                    ? `Última actualización: ${new Date(siteData.updatedAt).toLocaleString('es-CR')}`
                    : 'Usando valores por defecto'}
                </span>
                {isSuperAdmin ? (
                  <button
                    type="submit"
                    disabled={saveSiteMutation.isPending}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60 transition"
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    {saveSiteMutation.isPending ? 'Guardando...' : 'Guardar redes'}
                  </button>
                ) : null}
              </div>
            </form>

            {/* Live Social Overlay Preview */}
            <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Vista previa en portal público
                </p>
                <h2 className="text-base font-bold text-slate-900">Overlay de espera</h2>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950/90 p-5 text-center">
                <div className="mx-auto max-w-xs overflow-hidden rounded-2xl border border-white/15 bg-white shadow-xl">
                  <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-400" />
                  <div className="p-4 space-y-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      Premiático Costa Rica
                    </span>
                    <div>
                      <p className="text-base font-extrabold text-slate-900">
                        En breve la nueva campaña
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Atentos a nuestras redes sociales para el próximo lanzamiento.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {facebookUrl.trim() ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">
                          <FacebookIcon className="h-3.5 w-3.5 text-blue-600" />
                          Facebook
                        </span>
                      ) : null}
                      {instagramUrl.trim() ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">
                          <InstagramIcon className="h-3.5 w-3.5 text-pink-600" />
                          Instagram
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                        <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                        WhatsApp
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB: Empresa y Legal */}
      {!isSeller && effectiveActiveTab === 'legal' ? (
        <div className="space-y-4">
          {readOnlyNotice}
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isSuperAdmin) return;
                setSavedMsg(null);
                saveSiteMutation.mutate({
                  successText: 'Información legal y de empresa guardada correctamente.',
                  payload: buildSitePayload(),
                });
              }}
              className="rounded-2xl border bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-2.5 border-b pb-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">Datos de Empresa y Legal</h2>
                  <p className="text-xs text-slate-500">
                    Estos datos completan automáticamente las páginas de Condiciones de compra, Reglas de promociones y Privacidad.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre comercial
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    disabled={!isSuperAdmin}
                    value={companyBrandName}
                    onChange={(e) => setCompanyBrandName(e.target.value)}
                    placeholder="Premiático"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cédula jurídica / identificación
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    disabled={!isSuperAdmin}
                    value={companyLegalId}
                    onChange={(e) => setCompanyLegalId(e.target.value)}
                    placeholder="Ej. 3-101-123456"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razón social (operadora)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  disabled={!isSuperAdmin}
                  value={companyLegalName}
                  onChange={(e) => setCompanyLegalName(e.target.value)}
                  placeholder="Ej. Premiático Costa Rica S.A."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Domicilio físico en Costa Rica
                </label>
                <input
                  type="text"
                  maxLength={260}
                  disabled={!isSuperAdmin}
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                  placeholder="Ej. San José, Costa Rica"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Correo corporativo / atención
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    disabled={!isSuperAdmin}
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                    placeholder="soporte@premiatico.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sitio web oficial
                  </label>
                  <input
                    type="url"
                    maxLength={300}
                    disabled={!isSuperAdmin}
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                    placeholder="https://premiatico.mquirosp78.workers.dev"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </div>
              </div>

              {isSuperAdmin ? (
                <div className="flex justify-end pt-2 border-t">
                  <button
                    type="submit"
                    disabled={saveSiteMutation.isPending}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    {saveSiteMutation.isPending ? 'Guardando...' : 'Guardar Empresa y Legal'}
                  </button>
                </div>
              ) : null}
            </form>

            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
              <div className="border-b pb-2.5">
                <h3 className="text-sm font-bold text-slate-900">Documentos legales públicos</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Abrí cada página para verificar cómo se muestran los datos configurados.
                </p>
              </div>
              <div className="space-y-2">
                <Link
                  href="/condiciones-de-compra"
                  target="_blank"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50/50 transition"
                >
                  <span>Condiciones de compra</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </Link>
                <Link
                  href="/reglas-de-promociones"
                  target="_blank"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50/50 transition"
                >
                  <span>Reglas generales de promociones</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </Link>
                <Link
                  href="/privacidad"
                  target="_blank"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:border-blue-300 hover:bg-blue-50/50 transition"
                >
                  <span>Política de privacidad</span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </Link>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB: Web Pública */}
      {!isSeller && effectiveActiveTab === 'web' ? (
        <div className="space-y-4">
          {readOnlyNotice}
          <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!isSuperAdmin) return;
                setSavedMsg(null);
                saveSiteMutation.mutate({
                  successText: 'Configuración de la Web Pública guardada correctamente.',
                  payload: buildSitePayload(),
                });
              }}
              className="rounded-2xl border bg-white p-6 shadow-sm space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900">Portada y Web Pública</h2>
                    <p className="text-xs text-slate-500">
                      Personalizá los mensajes principales, la paleta de acento y los bloques visibles del sitio público.
                    </p>
                  </div>
                </div>
                {isSuperAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPublicHeroTitle('');
                      setPublicHeroSubtitle('');
                    }}
                    className="text-xs font-semibold text-slate-500 hover:text-blue-600 transition"
                  >
                    Usar textos predeterminados
                  </button>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Título principal del Hero
                </label>
                <input
                  type="text"
                  maxLength={140}
                  disabled={!isSuperAdmin}
                  value={publicHeroTitle}
                  onChange={(e) => setPublicHeroTitle(e.target.value)}
                  placeholder="Elegí tu combo, descubrí tus fichas y participá por grandes premios"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subtítulo del Hero
                </label>
                <textarea
                  rows={2}
                  maxLength={260}
                  disabled={!isSuperAdmin}
                  value={publicHeroSubtitle}
                  onChange={(e) => setPublicHeroSubtitle(e.target.value)}
                  placeholder="Adquirí tus pases digitales, recibí tus fichas asignadas al instante y pagá fácil con SINPE Móvil."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Paleta de acento de la portada
                </span>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {Object.values(PUBLIC_ACCENT_THEMES).map((opt) => {
                    const selected = publicAccentTheme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isSuperAdmin}
                        onClick={() => setPublicAccentTheme(opt.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-500/30'
                            : 'border-slate-200 hover:border-slate-300'
                        } disabled:opacity-60`}
                      >
                        <div className={`h-2 w-full rounded-full bg-gradient-to-r ${opt.swatchClass} mb-2`} />
                        <p className="text-xs font-bold text-slate-900">{opt.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{opt.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 cursor-pointer">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Mostrar pase interactivo en el Hero
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Tarjeta de ejemplo donde los visitantes pueden probar fichas al instante.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isSuperAdmin}
                    checked={publicShowHeroPass}
                    onChange={(e) => setPublicShowHeroPass(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-blue-600"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 ${
                    publicShowHeroPass ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Borde brillante rotativo en el pase
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Anima el borde del pase de muestra con los colores de la paleta elegida.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isSuperAdmin || !publicShowHeroPass}
                    checked={publicHeroPassGlow}
                    onChange={(e) => setPublicHeroPassGlow(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-blue-600"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 cursor-pointer">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      Mostrar franja &ldquo;¿Cómo funciona?&rdquo;
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Resumen compacto de 3 pasos debajo del Hero.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isSuperAdmin}
                    checked={publicShowHowItWorks}
                    onChange={(e) => setPublicShowHowItWorks(e.target.checked)}
                    className="h-4 w-4 shrink-0 accent-blue-600"
                  />
                </label>
              </div>

              {isSuperAdmin ? (
                <div className="flex justify-end pt-2 border-t">
                  <button
                    type="submit"
                    disabled={saveSiteMutation.isPending}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    {saveSiteMutation.isPending ? 'Guardando...' : 'Guardar Web Pública'}
                  </button>
                </div>
              ) : null}
            </form>

            {/* Vista previa compacta de la portada */}
            <section className="rounded-2xl border bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5">
                <h3 className="text-sm font-bold text-slate-900">Vista previa de portada</h3>
                <span className="text-[11px] font-medium text-slate-500">
                  {getPublicAccentTheme(publicAccentTheme).label}
                </span>
              </div>

              <div
                className={`rounded-2xl p-5 text-white ${getPublicAccentTheme(publicAccentTheme).heroBg}`}
              >
                <div className={publicShowHeroPass ? 'grid gap-4 sm:grid-cols-[1.2fr_0.8fr] items-center' : 'text-center space-y-2'}>
                  <div className={publicShowHeroPass ? 'space-y-2 text-left' : 'space-y-2 text-center'}>
                    <p className="text-sm font-extrabold leading-snug">
                      {publicHeroTitle.trim() ||
                        'Elegí tu combo, descubrí tus fichas y participá por grandes premios'}
                    </p>
                    <p className="text-[11px] text-white/80 leading-relaxed">
                      {publicHeroSubtitle.trim() ||
                        'Adquirí tus pases digitales, recibí tus fichas asignadas al instante y pagá fácil con SINPE Móvil.'}
                    </p>
                    <span className="inline-block rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-extrabold text-slate-950">
                      Explorar campañas
                    </span>
                  </div>
                  {publicShowHeroPass ? (
                    <div
                      className={`relative rounded-xl ${
                        publicHeroPassGlow ? 'p-[2px] overflow-hidden shadow-lg' : 'shadow-lg'
                      }`}
                    >
                      {publicHeroPassGlow ? (
                        <div
                          aria-hidden="true"
                          className="animate-hero-pass-spin pointer-events-none absolute -inset-[100%]"
                          style={{
                            backgroundImage:
                              getPublicAccentTheme(publicAccentTheme).passGlowGradient,
                          }}
                        />
                      ) : null}
                      <div className="relative rounded-[10px] bg-white p-3 text-slate-900 space-y-1.5">
                        <p className="text-[10px] font-bold text-slate-500">Pase de muestra</p>
                        <div className="grid grid-cols-2 gap-1 font-mono text-[10px] font-bold">
                          <span className="rounded bg-slate-100 py-1 text-center">04192</span>
                          <span className="rounded bg-slate-100 py-1 text-center">18734</span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>

              {publicShowHowItWorks ? (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[10px] text-slate-600">
                  <div><strong className="font-mono text-slate-900">01</strong> Elegí tu combo</div>
                  <div><strong className="font-mono text-slate-900">02</strong> Tus fichas</div>
                  <div><strong className="font-mono text-slate-900">03</strong> SINPE Móvil</div>
                </div>
              ) : null}
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB 5: Seguridad y Equipo */}
      {effectiveActiveTab === 'seguridad' ? (
        <div className="space-y-6">
          <ChangePasswordCard />
          {isSuperAdmin && meData?.admin.id ? (
            <AdminUsersPanel currentAdminId={meData.admin.id} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function AdminConfiguracionPage() {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <ConfiguracionContent />
    </Suspense>
  );
}
