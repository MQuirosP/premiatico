'use client';

import { useQuery } from '@tanstack/react-query';
import { Facebook, Instagram, Lock } from 'lucide-react';
import Link from 'next/link';
import { getPublicSupportInfo } from '@/services/support';

export function SiteFooter() {
  const { data: support } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
    staleTime: 60_000,
    retry: 1,
  });

  return (
    <footer className="border-t bg-white py-6 text-xs text-slate-500">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} Premiático · Costa Rica · ¡Más fichas, más emoción!</p>
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label="Enlaces rápidos" className="flex items-center gap-4 font-medium">
            <Link href="/#campanas" className="hover:text-blue-600 transition">
              Campañas
            </Link>
            <Link href="/ganadores" className="hover:text-amber-600 transition">
              Ganadores
            </Link>
            <Link href="/pedido" className="hover:text-blue-600 transition">
              Consultar pedido
            </Link>
          </nav>
          {support?.facebookUrl || support?.instagramUrl ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
              {support.facebookUrl ? (
                <a
                  href={support.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook de Premiático"
                  title="Facebook"
                  className="p-1 text-slate-400 hover:text-blue-600 transition"
                >
                  <Facebook className="h-3.5 w-3.5" />
                </a>
              ) : null}
              {support.instagramUrl ? (
                <a
                  href={support.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram de Premiático"
                  title="Instagram"
                  className="p-1 text-slate-400 hover:text-pink-600 transition"
                >
                  <Instagram className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>
          ) : null}
          <Link
            href="/admin"
            aria-label="Administración"
            title="Administración"
            className="p-1 text-slate-300 hover:text-slate-500 transition"
          >
            <Lock className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
