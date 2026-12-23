import type { PublicAccentTheme } from '@/services/settings';

export interface PublicAccentTokens {
  id: PublicAccentTheme;
  label: string;
  description: string;
  heroBg: string;
  heroBorder: string;
  heroMutedText: string;
  heroSecondaryBtn: string;
  stepBadge: string;
  primaryBtn: string;
  swatchClass: string;
  passGlowGradient: string;
  assistantTrigger: string;
  assistantAvatar: string;
}

export const PUBLIC_ACCENT_THEMES: Record<PublicAccentTheme, PublicAccentTokens> = {
  cobalt: {
    id: 'cobalt',
    label: 'Cobalto & Ámbar',
    description: 'Azul intenso clásico con acentos dorados.',
    heroBg: 'bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900',
    heroBorder: 'border-blue-500/30',
    heroMutedText: 'text-blue-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    primaryBtn: 'bg-blue-600 hover:bg-blue-700 text-white',
    swatchClass: 'from-blue-700 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #60a5fa 60deg, #fbbf24 120deg, transparent 180deg, #3b82f6 240deg, #fde68a 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-400/50 bg-gradient-to-r from-blue-600 to-blue-700 shadow-blue-950/60 hover:border-amber-300 hover:from-blue-500 hover:to-blue-600',
    assistantAvatar: 'from-blue-600 to-indigo-600 text-amber-300 ring-amber-400/35',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda & Dorado',
    description: 'Verde profundo con contraste cálido.',
    heroBg: 'bg-gradient-to-br from-emerald-800 via-teal-900 to-slate-950',
    heroBorder: 'border-emerald-500/30',
    heroMutedText: 'text-emerald-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    swatchClass: 'from-emerald-700 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #34d399 60deg, #fbbf24 120deg, transparent 180deg, #10b981 240deg, #fde68a 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-400/50 bg-gradient-to-r from-emerald-600 to-teal-700 shadow-emerald-950/60 hover:border-amber-300 hover:from-emerald-500 hover:to-teal-600',
    assistantAvatar: 'from-emerald-600 to-teal-700 text-amber-300 ring-amber-400/35',
  },
  slate: {
    id: 'slate',
    label: 'Grafito Nocturno',
    description: 'Oscuro sobrio con protagonismo en los premios.',
    heroBg: 'bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950',
    heroBorder: 'border-slate-700/60',
    heroMutedText: 'text-slate-300',
    heroSecondaryBtn: 'border-slate-600 bg-slate-800/80 text-slate-100 hover:bg-slate-700',
    stepBadge: 'bg-slate-100 text-slate-800 border-slate-300',
    primaryBtn: 'bg-slate-900 hover:bg-slate-800 text-white',
    swatchClass: 'from-slate-900 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #94a3b8 60deg, #fbbf24 120deg, transparent 180deg, #cbd5e1 240deg, #f59e0b 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-400/45 bg-gradient-to-r from-slate-800 to-slate-900 shadow-black/60 hover:border-amber-300 hover:from-slate-700 hover:to-slate-800',
    assistantAvatar: 'from-slate-700 to-slate-900 text-amber-300 ring-amber-400/35',
  },
  crimson: {
    id: 'crimson',
    label: 'Carmesí & Oro',
    description: 'Rojo intenso editorial con destellos dorados.',
    heroBg: 'bg-gradient-to-br from-red-700 via-rose-800 to-slate-950',
    heroBorder: 'border-red-500/30',
    heroMutedText: 'text-red-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-red-50 text-red-700 border-red-200',
    primaryBtn: 'bg-red-600 hover:bg-red-700 text-white',
    swatchClass: 'from-red-600 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #f87171 60deg, #fbbf24 120deg, transparent 180deg, #ef4444 240deg, #fde68a 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-400/50 bg-gradient-to-r from-red-600 to-rose-700 shadow-red-950/60 hover:border-amber-300 hover:from-red-500 hover:to-rose-600',
    assistantAvatar: 'from-red-600 to-rose-700 text-amber-300 ring-amber-400/35',
  },
  violet: {
    id: 'violet',
    label: 'Amatista & Neón',
    description: 'Violeta profundo con contraste vibrante.',
    heroBg: 'bg-gradient-to-br from-violet-800 via-purple-900 to-slate-950',
    heroBorder: 'border-violet-500/30',
    heroMutedText: 'text-violet-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-violet-50 text-violet-700 border-violet-200',
    primaryBtn: 'bg-violet-600 hover:bg-violet-700 text-white',
    swatchClass: 'from-violet-600 to-fuchsia-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #a78bfa 60deg, #e879f9 120deg, transparent 180deg, #8b5cf6 240deg, #f0abfc 300deg, transparent 360deg)',
    assistantTrigger:
      'border-fuchsia-400/50 bg-gradient-to-r from-violet-600 to-purple-700 shadow-violet-950/60 hover:border-fuchsia-300 hover:from-violet-500 hover:to-purple-600',
    assistantAvatar: 'from-violet-600 to-purple-700 text-fuchsia-200 ring-fuchsia-400/35',
  },
  sunset: {
    id: 'sunset',
    label: 'Terracota & Ámbar',
    description: 'Naranja quemado energético con acento cálido.',
    heroBg: 'bg-gradient-to-br from-orange-700 via-amber-800 to-slate-950',
    heroBorder: 'border-orange-500/30',
    heroMutedText: 'text-orange-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-orange-50 text-orange-700 border-orange-200',
    primaryBtn: 'bg-orange-600 hover:bg-orange-700 text-white',
    swatchClass: 'from-orange-600 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #fb923c 60deg, #fbbf24 120deg, transparent 180deg, #f97316 240deg, #fde68a 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-300/60 bg-gradient-to-r from-orange-600 to-amber-700 shadow-orange-950/60 hover:border-amber-200 hover:from-orange-500 hover:to-amber-600',
    assistantAvatar: 'from-orange-600 to-amber-700 text-amber-200 ring-amber-300/40',
  },
  ocean: {
    id: 'ocean',
    label: 'Océano & Cian',
    description: 'Azul marino profundo con brillo turquesa.',
    heroBg: 'bg-gradient-to-br from-cyan-800 via-sky-900 to-slate-950',
    heroBorder: 'border-cyan-500/30',
    heroMutedText: 'text-cyan-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    primaryBtn: 'bg-cyan-600 hover:bg-cyan-700 text-white',
    swatchClass: 'from-cyan-600 to-sky-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #22d3ee 60deg, #38bdf8 120deg, transparent 180deg, #06b6d4 240deg, #7dd3fc 300deg, transparent 360deg)',
    assistantTrigger:
      'border-cyan-300/55 bg-gradient-to-r from-cyan-600 to-sky-700 shadow-cyan-950/60 hover:border-cyan-200 hover:from-cyan-500 hover:to-sky-600',
    assistantAvatar: 'from-cyan-600 to-sky-700 text-cyan-200 ring-cyan-300/40',
  },
  magenta: {
    id: 'magenta',
    label: 'Fucsia & Ciruela',
    description: 'Púrpura moderno con acento fucsia.',
    heroBg: 'bg-gradient-to-br from-fuchsia-800 via-pink-900 to-slate-950',
    heroBorder: 'border-fuchsia-500/30',
    heroMutedText: 'text-fuchsia-100/90',
    heroSecondaryBtn: 'border-white/25 bg-white/10 text-white hover:bg-white/20',
    stepBadge: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    primaryBtn: 'bg-fuchsia-600 hover:bg-fuchsia-700 text-white',
    swatchClass: 'from-fuchsia-600 to-pink-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #e879f9 60deg, #f472b6 120deg, transparent 180deg, #d946ef 240deg, #f9a8d4 300deg, transparent 360deg)',
    assistantTrigger:
      'border-pink-300/55 bg-gradient-to-r from-fuchsia-600 to-pink-700 shadow-fuchsia-950/60 hover:border-pink-200 hover:from-fuchsia-500 hover:to-pink-600',
    assistantAvatar: 'from-fuchsia-600 to-pink-700 text-pink-200 ring-pink-300/40',
  },
  gold: {
    id: 'gold',
    label: 'Oro VIP & Carbón',
    description: 'Negro carbón premium con acento dorado.',
    heroBg: 'bg-gradient-to-br from-stone-900 via-neutral-900 to-amber-950',
    heroBorder: 'border-amber-500/40',
    heroMutedText: 'text-amber-100/90',
    heroSecondaryBtn: 'border-amber-400/30 bg-amber-500/10 text-amber-100 hover:bg-amber-500/20',
    stepBadge: 'bg-amber-50 text-amber-800 border-amber-200',
    primaryBtn: 'bg-amber-500 hover:bg-amber-600 text-slate-950',
    swatchClass: 'from-neutral-900 to-amber-400',
    passGlowGradient:
      'conic-gradient(from 0deg, transparent 0deg, #fbbf24 60deg, #fef08a 120deg, transparent 180deg, #d97706 240deg, #fde047 300deg, transparent 360deg)',
    assistantTrigger:
      'border-amber-400/70 bg-gradient-to-r from-stone-900 to-amber-950 shadow-amber-950/60 hover:border-amber-300 hover:from-stone-800 hover:to-amber-900',
    assistantAvatar: 'from-stone-800 to-amber-900 text-amber-300 ring-amber-400/50',
  },
};

export function getPublicAccentTheme(theme?: PublicAccentTheme | null): PublicAccentTokens {
  if (theme && theme in PUBLIC_ACCENT_THEMES) {
    return PUBLIC_ACCENT_THEMES[theme];
  }
  return PUBLIC_ACCENT_THEMES.cobalt;
}
