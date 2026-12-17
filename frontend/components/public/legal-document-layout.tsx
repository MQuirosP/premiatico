'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Printer } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { getPublicSupportInfo, type PublicSupportInfo } from '@/services/support';

const LEGAL_NAV = [
  { href: '/condiciones-de-compra', label: 'Condiciones de compra' },
  { href: '/reglas-de-promociones', label: 'Reglas de promociones' },
  { href: '/privacidad', label: 'Privacidad' },
];

export function formatLegalPhone(phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return phone || '8888 7777';
}

export function getCompanyDetails(support?: PublicSupportInfo) {
  return {
    brandName: support?.companyBrandName?.trim() || 'Premiático',
    legalName: support?.companyLegalName?.trim() || 'Operadora autorizada de Premiático',
    legalId: support?.companyLegalId?.trim() || null,
    address: support?.companyAddress?.trim() || 'San José, Costa Rica',
    email: support?.companyEmail?.trim() || null,
    website: support?.companyWebsite?.trim() || null,
    whatsapp: formatLegalPhone(support?.supportWhatsapp ?? support?.sinpePhone),
    sinpePhone: formatLegalPhone(support?.sinpePhone),
    sinpeHolder: support?.sinpeHolderName?.trim() || 'Premiático Costa Rica',
    updatedAtLabel: support?.siteUpdatedAt
      ? new Date(support.siteUpdatedAt).toLocaleDateString('es-CR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '17 de diciembre de 2026',
  };
}

export function LegalDocumentLayout({
  title,
  children,
}: {
  title: string;
  children: (support: PublicSupportInfo | undefined) => ReactNode;
}) {
  const pathname = usePathname();
  const { data: support } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
    staleTime: 60_000,
    retry: 1,
  });

  const company = getCompanyDetails(support);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:scale-95 transition"
          >
            <Printer className="h-3.5 w-3.5" />
            Guardar / imprimir
          </button>
        </div>

        {/* Navegación entre documentos legales */}
        <nav
          aria-label="Documentos legales"
          className="flex flex-wrap gap-2 print:hidden"
        >
          {LEGAL_NAV.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6">
          <header className="border-b border-slate-200 pb-5 space-y-1.5">
            <p className="text-xs font-semibold text-blue-600">{company.brandName} · Costa Rica</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {title}
            </h1>
            <p className="text-xs text-slate-500">Actualización: {company.updatedAtLabel}</p>
          </header>

          <div className="space-y-6 text-sm text-slate-700 leading-relaxed">
            {children(support)}
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
