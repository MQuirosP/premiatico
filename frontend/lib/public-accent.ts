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
  },
};

export function getPublicAccentTheme(theme?: PublicAccentTheme | null): PublicAccentTokens {
  if (theme && theme in PUBLIC_ACCENT_THEMES) {
    return PUBLIC_ACCENT_THEMES[theme];
  }
  return PUBLIC_ACCENT_THEMES.cobalt;
}
