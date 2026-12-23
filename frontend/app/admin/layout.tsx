'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Receipt,
  Server,
  Settings,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  TrendingUp,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/components/theme-provider';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { getAdminRoleLabel } from '@/lib/domain-constants';
import { getAdminDashboardRequest } from '@/services/admin';
import { getAdminMeRequest, logoutAdminRequest } from '@/services/auth';

const staffDirectItems = [
  { href: '/admin', label: 'Resumen', icon: LayoutDashboard },
  { href: '/admin/campanas', label: 'Campañas', icon: Megaphone },
  { href: '/admin/sorteos', label: 'Centro de Sorteos', icon: Trophy },
  { href: '/admin/pedidos', label: 'Pedidos y pagos', icon: Receipt },
];

const staffNavGroups = [
  {
    key: 'catalog',
    label: 'Catálogo y Clientes',
    icon: FolderKanban,
    items: [
      { href: '/admin/categorias', label: 'Categorías', icon: Tag },
      { href: '/admin/pases', label: 'Pases y Fichas', icon: Ticket },
      { href: '/admin/clientes', label: 'Clientes', icon: Users },
    ],
  },
  {
    key: 'finance',
    label: 'Finanzas y Caja',
    icon: Landmark,
    items: [
      { href: '/admin/finanzas', label: 'Finanzas por campaña', icon: TrendingUp },
      { href: '/admin/vendedores', label: 'Vendedores y Caja', icon: UserCheck },
      { href: '/admin/finanzas?tab=reportes', label: 'Reportería Contable', icon: FileSpreadsheet },
    ],
  },
  {
    key: 'system',
    label: 'Sistema',
    icon: Settings,
    items: [
      { href: '/admin/configuracion', label: 'Configuración', icon: Settings },
      { href: '/admin/auditoria', label: 'Registros del sistema', icon: Server },
    ],
  },
];

function StaffNavContent({
  pathname,
  pendingPayments,
  onNavigate,
}: {
  pathname: string;
  pendingPayments: number;
  onNavigate?: () => void;
}) {
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');

  const isHrefActive = (href: string) => {
    const [baseHref, query] = href.split('?');
    if (query === 'tab=reportes') {
      return (
        (pathname === '/admin/finanzas' || pathname === '/admin/finanzas/') &&
        currentTab === 'reportes'
      );
    }
    if (baseHref === '/admin/finanzas') {
      return (
        (pathname === '/admin/finanzas' || pathname === '/admin/finanzas/') &&
        currentTab !== 'reportes'
      );
    }
    return (
      pathname === baseHref ||
      pathname === `${baseHref}/` ||
      (baseHref !== '/admin' && pathname.startsWith(`${baseHref}/`))
    );
  };

  const activeGroupKey =
    staffNavGroups.find((g) => g.items.some((item) => isHrefActive(item.href)))?.key ?? null;

  const [openGroupKey, setOpenGroupKey] = useState<string | null>(activeGroupKey);

  useEffect(() => {
    setOpenGroupKey(activeGroupKey);
  }, [activeGroupKey]);

  const toggleGroup = (key: string) => {
    setOpenGroupKey((prev) => (prev === key ? null : key));
  };

  return (
    <div className="space-y-1">
      {staffDirectItems.map((item) => {
        const Icon = item.icon;
        const active = isHrefActive(item.href);
        const showPendingBadge = item.href === '/admin/pedidos' && pendingPayments > 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
            {showPendingBadge ? (
              <span
                aria-label={`${pendingPayments} pagos pendientes`}
                className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
              >
                {pendingPayments > 99 ? '99+' : pendingPayments}
              </span>
            ) : null}
          </Link>
        );
      })}

      <div className="pt-2 space-y-1.5">
        {staffNavGroups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = openGroupKey === group.key;
          const hasActiveChild = group.items.some((i) => isHrefActive(i.href));

          return (
            <div key={group.key} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={isOpen}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  hasActiveChild
                    ? 'text-blue-700 dark:text-blue-300'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{group.label}</span>
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <div
                aria-hidden={!isOpen}
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
                  isOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="ml-3 border-l border-slate-200 pl-2 py-0.5 space-y-0.5 dark:border-slate-800">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isHrefActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onNavigate}
                          tabIndex={isOpen ? undefined : -1}
                          className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                            active
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const sellerNavItems = [
  { href: '/admin/vender', label: 'Punto de Venta', icon: ShoppingBag },
  { href: '/admin/mis-ventas', label: 'Mis Ventas', icon: ClipboardList },
  { href: '/admin/mi-caja', label: 'Mi Caja y Comisiones', icon: Wallet },
  { href: '/admin/configuracion', label: 'Configuración', icon: Settings },
];

const SELLER_ALLOWED_PREFIXES = [
  '/admin/vender',
  '/admin/mis-ventas',
  '/admin/mi-caja',
  '/admin/configuracion',
];

const formatRoleLabel = getAdminRoleLabel;

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const isLoginPage = pathname === '/admin/login' || pathname === '/admin/login/';

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-me'],
    queryFn: getAdminMeRequest,
    enabled: !isLoginPage,
    retry: false,
  });

  const isSeller = data?.admin.role === 'SELLER';
  const { setTheme } = useTheme();
  const syncedThemeUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!data?.admin) return;
    if (syncedThemeUserRef.current === data.admin.id) return;
    syncedThemeUserRef.current = data.admin.id;
    if (data.admin.themePreference) {
      setTheme(data.admin.themePreference);
    }
  }, [data?.admin, setTheme]);

  const { data: dashboardStats } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => getAdminDashboardRequest(),
    enabled: !isLoginPage && Boolean(data) && !isSeller,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!isLoginPage && isSeller) {
      const allowed = SELLER_ALLOWED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );
      if (!allowed) {
        router.replace('/admin/vender');
      }
    }
  }, [isLoginPage, isSeller, pathname, router]);

  const pendingPayments = dashboardStats?.pendingPayments ?? 0;

  const logoutMutation = useMutation({
    mutationFn: logoutAdminRequest,
    onSuccess: () => {
      setConfirmLogoutOpen(false);
      queryClient.clear();
      router.replace('/admin/login');
    },
  });

  useEffect(() => {
    if (!isLoginPage && isError) {
      router.replace('/admin/login');
    }
  }, [isLoginPage, isError, router]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isLoading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600 dark:text-blue-400" />
            <span>Verificando sesión...</span>
          </div>
        </div>
      </div>
    );
  }

  const renderNavLinks = (onNavigate?: () => void) => {
    if (!isSeller) {
      return (
        <Suspense fallback={null}>
          <StaffNavContent
            pathname={pathname}
            pendingPayments={pendingPayments}
            onNavigate={onNavigate}
          />
        </Suspense>
      );
    }

    return sellerNavItems.map((item) => {
      const Icon = item.icon;
      const active =
        pathname === item.href ||
        pathname === `${item.href}/` ||
        (item.href !== '/admin' && pathname.startsWith(`${item.href}/`));
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </Link>
      );
    });
  };

  return (
    <div className="h-dvh overflow-hidden flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950">
      <header className="md:hidden flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shrink-0 z-30 dark:border-slate-800 dark:bg-slate-900">
        <Link
          href={isSeller ? '/admin/vender' : '/admin'}
          className="flex items-center gap-2 font-bold text-lg text-blue-600 dark:text-blue-400"
        >
          <Sparkles className="h-5 w-5 text-amber-500" />
          <span>Premiático</span>
        </Link>

        <button
          type="button"
          aria-label="Abrir menú administrativo"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      <aside className="hidden md:flex w-64 h-full shrink-0 flex-col border-r border-slate-200 bg-white overflow-y-auto dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 font-bold text-lg text-blue-600 dark:border-slate-800 dark:text-blue-400">
          <Sparkles className="h-5 w-5 text-amber-500" />
          <span>Premiático</span>
        </div>

        <nav className="flex-1 space-y-1 p-3">{renderNavLinks()}</nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {data.admin.name} ({formatRoleLabel(data.admin.role)})
          </div>
          <button
            type="button"
            onClick={() => setConfirmLogoutOpen(true)}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div
        aria-hidden={!drawerOpen}
        className={`fixed inset-0 z-50 md:hidden flex transition-opacity duration-300 ease-out ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          className={`relative z-10 flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-2xl overflow-y-auto transition-transform duration-300 ease-out dark:bg-slate-900 ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2 font-bold text-base text-blue-600 dark:text-blue-400">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>Premiático</span>
            </div>
            <button
              type="button"
              aria-label="Cerrar menú administrativo"
              onClick={() => setDrawerOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {renderNavLinks(() => setDrawerOpen(false))}
          </nav>

          <div className="border-t border-slate-200 p-3 dark:border-slate-800">
            <div className="px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {data.admin.name} ({formatRoleLabel(data.admin.role)})
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setConfirmLogoutOpen(true);
              }}
              className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </aside>
      </div>

      <main className="flex-1 min-w-0 h-full overflow-y-auto p-4 sm:p-6 lg:p-8">{children}</main>

      <ConfirmDialog
        open={confirmLogoutOpen}
        title="¿Cerrar sesión?"
        description="Se cerrará tu sesión actual en el panel administrativo. Tendrás que volver a iniciar sesión para continuar."
        confirmLabel="Cerrar sesión"
        cancelLabel="Cancelar"
        variant="danger"
        isPending={logoutMutation.isPending}
        onConfirm={() => logoutMutation.mutate()}
        onCancel={() => setConfirmLogoutOpen(false)}
      />
    </div>
  );
}
