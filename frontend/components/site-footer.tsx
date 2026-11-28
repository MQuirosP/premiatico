import { Lock } from 'lucide-react';
import Link from 'next/link';

export function SiteFooter() {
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
