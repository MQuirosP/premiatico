'use client';

import { RefreshCw, ShieldCheck, Ticket } from 'lucide-react';
import { useState } from 'react';
import { getPublicAccentTheme } from '@/lib/public-accent';
import type { PublicAccentTheme } from '@/services/settings';

const SAMPLE_SETS: Array<{ ref: string; numbers: string[]; draw: string }> = [
  { ref: 'PRM-84F2A', numbers: ['04192', '18734', '52091', '79410'], draw: 'Juega viernes · 7:30 p. m.' },
  { ref: 'PRM-31C9B', numbers: ['00914', '26480', '47315', '88203'], draw: 'Juega martes · 7:30 p. m.' },
  { ref: 'PRM-67E4D', numbers: ['11508', '39247', '64812', '95031'], draw: 'Juega domingo · 7:30 p. m.' },
];

export function HeroPassPreview({
  accentTheme,
  glowEnabled = true,
}: {
  accentTheme?: PublicAccentTheme | null;
  glowEnabled?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const sample = SAMPLE_SETS[index] ?? SAMPLE_SETS[0]!;
  const accent = getPublicAccentTheme(accentTheme);

  const handleShuffle = () => {
    setIndex((prev) => (prev + 1) % SAMPLE_SETS.length);
  };

  return (
    <div className="relative mx-auto w-full max-w-sm">
      {glowEnabled ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-[28px] opacity-65 blur-md overflow-hidden"
        >
          <div
            className="animate-hero-pass-spin absolute -inset-[100%]"
            style={{ backgroundImage: accent.passGlowGradient }}
          />
        </div>
      ) : null}

      <div
        className={`relative rounded-[26px] ${
          glowEnabled ? 'p-[2px] overflow-hidden shadow-2xl' : ''
        }`}
      >
        {glowEnabled ? (
          <div
            aria-hidden="true"
            className="animate-hero-pass-spin pointer-events-none absolute -inset-[100%]"
            style={{ backgroundImage: accent.passGlowGradient }}
          />
        ) : null}

        <div
          className={`relative rounded-3xl ${
            glowEnabled ? '' : 'border border-white/20 shadow-2xl'
          } bg-white text-slate-900 overflow-hidden`}
        >
        {/* Franja superior tipo boleto */}
        <div className="flex items-center justify-between bg-slate-950 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-bold tracking-wide">Pase Digital de Muestra</span>
          </div>
          <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
            {sample.ref}
          </span>
        </div>

        {/* Cuerpo del pase */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tus fichas asignadas</span>
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verificadas
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {sample.numbers.map((num) => (
              <div
                key={num}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center font-mono text-lg font-extrabold tracking-widest text-slate-900 tabular-nums"
              >
                {num}
              </div>
            ))}
          </div>

          {/* Separador perforado */}
          <div className="relative flex items-center py-1">
            <span className="-ml-7 h-4 w-4 rounded-full bg-slate-900/75 border border-white/15 shrink-0" />
            <div className="w-full border-t border-dashed border-slate-300" />
            <span className="-mr-7 h-4 w-4 rounded-full bg-slate-900/75 border border-white/15 shrink-0" />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">{sample.draw}</span>
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-95"
            >
              <RefreshCw className="h-3 w-3" />
              Probar otras fichas
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
