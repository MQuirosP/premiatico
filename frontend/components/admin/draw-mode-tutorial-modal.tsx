'use client';

import {
  Award,
  CalendarClock,
  CheckCircle2,
  HelpCircle,
  Layers,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CAMPAIGN_DRAW_MODE, type CampaignDrawMode } from '@/lib/domain-constants';

export type TutorialTab = CampaignDrawMode | 'PRIZE_FIELDS';

interface DrawModeTutorialModalProps {
  open: boolean;
  initialTab?: TutorialTab;
  onClose: () => void;
}

const TABS: Array<{ id: TutorialTab; label: string }> = [
  { id: CAMPAIGN_DRAW_MODE.SINGLE_WINNER, label: 'Sorteo único (1 ganador)' },
  { id: CAMPAIGN_DRAW_MODE.MULTI_PRIZE, label: 'Múltiples premios / sorteos' },
  { id: 'PRIZE_FIELDS', label: 'Guía de campos (Paso 5)' },
];

export function DrawModeTutorialModal({
  open,
  initialTab = CAMPAIGN_DRAW_MODE.SINGLE_WINNER,
  onClose,
}: DrawModeTutorialModalProps) {
  const [activeTab, setActiveTab] = useState<TutorialTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial de modalidades de campaña"
    >
      <div
        className="animate-modal-in w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Guía de modalidades y configuración de sorteos
              </h2>
              <p className="text-xs text-slate-500">
                Entendé cómo funciona cada modalidad, cuándo se cierra la campaña y qué significa cada campo.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            aria-label="Cerrar guía"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        <div className="overflow-y-auto p-5 space-y-4 text-[13px] text-slate-800 dark:text-slate-200 leading-relaxed">
          {activeTab === CAMPAIGN_DRAW_MODE.SINGLE_WINNER ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 space-y-1.5 dark:border-blue-800 dark:bg-blue-950/50">
                <p className="font-bold text-blue-950 dark:text-blue-100 flex items-center gap-1.5 text-sm">
                  <Trophy className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  ¿Cuándo usar Sorteo único (1 ganador)?
                </p>
                <p className="text-slate-800 dark:text-slate-100">
                  Es la rifa tradicional de <strong>un único premio mayor</strong> (ej. una moto, un carro o
                  ₡5,000,000) definido por <strong>un solo número ganador</strong> al cierre de la campaña.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">1. Configuración (Paso 2)</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Definís el total de fichas (de 2 a 5 dígitos, ej. <span className="font-mono">0000–9999</span>)
                    y la fecha de cierre/sorteo principal en el Paso 1.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">2. Sorteos Flash opcionales (Paso 5)</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Si querés premiar mientras la campaña sigue vendiendo (ej. <em>&ldquo;entre quienes compren hoy se
                    rifan ₡100,000&rdquo;</em>), agregás <strong>Sorteos Flash</strong>. No cierran la campaña.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">3. Evaluación en Centro de Sorteos</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Al llegar la fecha del sorteo principal, ingresás el número ganador (ej. de Tica Noche o Lotería
                    Nacional) en la tarjeta de <strong>Ganador Principal</strong>.
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1 dark:border-emerald-800 dark:bg-emerald-950/50">
                  <p className="font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    4. Cierre automático
                  </p>
                  <p className="text-slate-800 dark:text-slate-100">
                    En cuanto evaluás el número ganador principal, la campaña pasa automáticamente a estado{' '}
                    <strong>Completada</strong>.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === CAMPAIGN_DRAW_MODE.MULTI_PRIZE ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5 dark:border-amber-800 dark:bg-amber-950/45">
                <p className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5 text-sm">
                  <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  ¿Cuándo usar Múltiples premios / sorteos?
                </p>
                <p className="text-slate-800 dark:text-slate-100">
                  Ideal cuando una misma campaña tiene <strong>varios premios independientes</strong> (ej. 1.º, 2.º y
                  3.er lugar, varios premios en un evento, o <strong>sorteos diarios</strong> durante varios días).
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">1. Configuración (Paso 2)</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Seleccionás <strong>Múltiples premios / sorteos</strong>. El sistema desactiva el ganador único
                    global para que cada premio tenga su propio resultado.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">2. Creás cada premio (Paso 5)</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    Agregás cada premio por separado (ej. <em>1 Truca Roja</em>, <em>2do Premio ₡500,000</em>) o una{' '}
                    <strong>Serie diaria por fechas</strong> si se sortea uno cada día.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="font-bold text-slate-900 dark:text-white">3. Evaluación uno por uno</p>
                  <p className="text-slate-700 dark:text-slate-200">
                    En <strong>Sorteos</strong> evaluás cada premio individualmente (con número ganador manual o
                    tómbola aleatoria). Si faltan premios y las ventas siguen abiertas, la campaña sigue{' '}
                    <strong>Activa</strong>.
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-1 dark:border-emerald-800 dark:bg-emerald-950/50">
                  <p className="font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    4. Cierre cuando terminan todos
                  </p>
                  <p className="text-slate-800 dark:text-slate-100">
                    La campaña pasa a estado <strong>Completada</strong> únicamente cuando{' '}
                    <strong>todos los premios</strong> hayan sido evaluados.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 'PRIZE_FIELDS' ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-amber-500" />
                  Modos de creación en el Paso 5
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
                  <li>
                    <strong>Premio individual / lote:</strong> Creás 1 premio (o varios idénticos si cambiás{' '}
                    <em>Cantidad a crear</em>, ej. 3 premios iguales quedan como <code>#1</code>, <code>#2</code>,{' '}
                    <code>#3</code>).
                  </li>
                  <li>
                    <strong>Serie diaria por fechas:</strong> Si rifás el mismo premio todos los días entre una fecha
                    inicio y fin (máx. 60 días), crea 1 premio por cada día con la hora que indiques.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Campos básicos clave
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
                  <li>
                    <strong>Sorteo de referencia:</strong> Texto informativo (ej. <em>Tica Noche</em>,{' '}
                    <em>Lotería Nacional</em> o <em>Tómbola interna</em>).
                  </li>
                  <li>
                    <strong>Fecha / hora del sorteo:</strong> Opcional. Si ponés una fecha futura, el sistema protege
                    el premio y no deja evaluarlo antes de esa hora.
                  </li>
                  <li>
                    <strong>Compra mínima (CRC):</strong> Opcional. Dejalo vacío para que participen todas las fichas
                    sin importar el monto gastado.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Criterios avanzados (todos opcionales)
                </p>
                <p className="text-slate-700 dark:text-slate-200">
                  Si participan todos los compradores por igual, podés ocultar este bloque y dejarlo como viene.
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
                  <li>
                    <strong>Alcance del monto / fichas mínimas:</strong> Revisar el mínimo{' '}
                    <em>por pedido individual</em> o sumando todo lo <em>acumulado por el cliente</em> en la campaña.
                  </li>
                  <li>
                    <strong>Peso en tómbola aleatoria:</strong> <em>1 oportunidad por ficha</em> (más fichas = más
                    chances) o <em>1 oportunidad por cliente único</em> (todos igual probabilidad).
                  </li>
                  <li>
                    <strong>Ventana de compra / Canal / Combo:</strong> Sirven para limitar el premio a compras en un
                    rango horario, solo Web o solo POS, o a quienes compraron un combo específico.
                  </li>
                </ul>
              </div>
            </div>
          ) : null}
        </div>

        {/* Pie */}
        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
