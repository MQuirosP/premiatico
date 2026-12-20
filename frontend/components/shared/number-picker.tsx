'use client';

import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  checkCampaignNumbersRequest,
  searchCampaignNumbersBySuffixRequest,
  type NumberAvailabilityResult,
} from '@/services/campaigns';

interface NumberPickerProps {
  campaignId: string;
  totalFichas: number;
  digits: number;
  maxSelectable: number;
  selectedNumbers: string[];
  onChange: (numbers: string[]) => void;
}

export function NumberPicker({
  campaignId,
  totalFichas,
  digits,
  maxSelectable,
  selectedNumbers,
  onChange,
}: NumberPickerProps) {
  const safeDigits = Math.min(5, Math.max(2, digits));
  const [wheelDigits, setWheelDigits] = useState<number[]>(() => Array(safeDigits).fill(0));
  const [searchInput, setSearchInput] = useState('');
  const [liveStatus, setLiveStatus] = useState<NumberAvailabilityResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const [suffixResults, setSuffixResults] = useState<string[] | null>(null);
  const [suffixSearched, setSuffixSearched] = useState<string | null>(null);
  const [isSearchingSuffix, setIsSearchingSuffix] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const prevSelectedCountRef = useRef(selectedNumbers.length);

  useEffect(() => {
    setSuffixResults(null);
    setSuffixSearched(null);
    setSearchInput('');
    setLocalError(null);
  }, [campaignId]);

  useEffect(() => {
    if (prevSelectedCountRef.current > 0 && selectedNumbers.length === 0) {
      setSuffixResults(null);
      setSuffixSearched(null);
    }
    prevSelectedCountRef.current = selectedNumbers.length;
  }, [selectedNumbers.length]);

  useEffect(() => {
    setWheelDigits((prev) => {
      if (prev.length === safeDigits) return prev;
      return Array(safeDigits).fill(0);
    });
  }, [safeDigits]);

  const currentNumber = useMemo(
    () => wheelDigits.map((d) => String(d)).join(''),
    [wheelDigits],
  );

  // Live availability check for current wheel number (debounced)
  useEffect(() => {
    if (!campaignId || currentNumber.length !== safeDigits) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setIsChecking(true);
      try {
        const res = await checkCampaignNumbersRequest(campaignId, [currentNumber]);
        if (active) {
          setLiveStatus(res.results[0] ?? null);
        }
      } catch {
        if (active) setLiveStatus(null);
      } finally {
        if (active) setIsChecking(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [campaignId, currentNumber, safeDigits]);

  const stepDigit = (index: number, delta: 1 | -1) => {
    setLocalError(null);
    setWheelDigits((prev) =>
      prev.map((val, idx) => (idx === index ? (val + delta + 10) % 10 : val)),
    );
  };

  const setDigitDirect = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(-1);
    const num = clean ? Number.parseInt(clean, 10) : 0;
    setWheelDigits((prev) => prev.map((val, idx) => (idx === index ? num : val)));
  };

  const addNumber = (num: string) => {
    setLocalError(null);
    if (selectedNumbers.includes(num)) {
      setLocalError(`El número ${num} ya está en tu selección.`);
      return;
    }
    if (selectedNumbers.length >= maxSelectable) {
      setLocalError(`Ya alcanzaste el máximo de ${maxSelectable} ficha(s).`);
      return;
    }
    onChange([...selectedNumbers, num]);
  };

  const removeNumber = (num: string) => {
    setLocalError(null);
    onChange(selectedNumbers.filter((n) => n !== num));
  };

  const handleSearchInputChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, safeDigits);
    setSearchInput(clean);
    setLocalError(null);
    if (clean.length === safeDigits) {
      setWheelDigits(clean.split('').map((c) => Number.parseInt(c, 10)));
    }
  };

  const handleSuffixSearch = async (suffixToSearch: string) => {
    if (!/^\d{2}$/.test(suffixToSearch)) return;
    setIsSearchingSuffix(true);
    setLocalError(null);
    try {
      const res = await searchCampaignNumbersBySuffixRequest(campaignId, suffixToSearch, 12);
      setSuffixResults(res.available);
      setSuffixSearched(res.suffix);
    } catch {
      setLocalError('No se pudo buscar por terminación.');
    } finally {
      setIsSearchingSuffix(false);
    }
  };

  const lastTwo = currentNumber.slice(-2);
  const hasResultsForTyped = suffixResults !== null && suffixSearched === searchInput;
  const hasResultsForWheel = suffixResults !== null && suffixSearched === lastTwo;
  const canAddCurrent =
    Boolean(liveStatus?.valid && liveStatus?.available) &&
    !selectedNumbers.includes(currentNumber) &&
    selectedNumbers.length < maxSelectable;

  const remainingSlots = Math.max(0, maxSelectable - selectedNumbers.length);
  const maxPool = Math.min(100000, Math.max(10, totalFichas));

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:p-5 space-y-5">
      {/* Header + Search Input */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Buscador o selector de dígitos ({safeDigits} dígitos · 00
            {safeDigits > 2 ? '0'.repeat(safeDigits - 2) : ''} –{' '}
            {String(maxPool - 1).padStart(safeDigits, '0')})
          </p>
          <span className="text-xs font-bold text-blue-700">
            {selectedNumbers.length} / {maxSelectable} seleccionados
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              inputMode="numeric"
              value={searchInput}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              placeholder={
                safeDigits > 2
                  ? `Escribí ${safeDigits} dígitos o los últimos 2 (ej. 45)`
                  : 'Escribí 2 dígitos (00 - 99)'
              }
              className="h-10 w-full rounded-xl border bg-white pl-9 pr-3 text-sm font-mono"
            />
          </div>

          {safeDigits > 2 && /^\d{2}$/.test(searchInput) ? (
            <button
              type="button"
              disabled={isSearchingSuffix}
              onClick={() => handleSuffixSearch(searchInput)}
              className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              {isSearchingSuffix ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              {hasResultsForTyped
                ? `Otros terminados en ${searchInput}`
                : `Buscar terminados en ${searchInput}`}
            </button>
          ) : safeDigits > 2 ? (
            <button
              type="button"
              disabled={isSearchingSuffix}
              onClick={() => handleSuffixSearch(lastTwo)}
              className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              {isSearchingSuffix ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              )}
              {hasResultsForWheel
                ? `Otros terminados en ${lastTwo}`
                : `Ver terminados en ${lastTwo}`}
            </button>
          ) : null}
        </div>
      </div>

      {/* Time-style Digit Wheel Selector */}
      <div className="rounded-xl border bg-white p-3 sm:p-4 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-1 sm:gap-2">
            {wheelDigits.map((digit, idx) => {
              const isLastTwo = safeDigits > 2 && idx >= safeDigits - 2;
              return (
                <div key={idx} className="flex flex-col items-center">
                  <button
                    type="button"
                    aria-label={`Subir dígito ${idx + 1}`}
                    onClick={() => stepDigit(idx, 1)}
                    className="flex h-8 w-9 sm:w-12 items-center justify-center rounded-t-lg border border-b-0 bg-slate-50 text-slate-600 hover:bg-slate-100 active:bg-slate-200"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`Dígito ${idx + 1}`}
                    value={digit}
                    onChange={(e) => setDigitDirect(idx, e.target.value)}
                    className={`h-11 sm:h-12 w-9 sm:w-12 border text-center font-mono text-lg sm:text-xl font-extrabold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isLastTwo
                        ? 'border-blue-300 bg-blue-50/50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  />
                  <button
                    type="button"
                    aria-label={`Bajar dígito ${idx + 1}`}
                    onClick={() => stepDigit(idx, -1)}
                    className="flex h-8 w-9 sm:w-12 items-center justify-center rounded-b-lg border border-t-0 bg-slate-50 text-slate-600 hover:bg-slate-100 active:bg-slate-200"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  {safeDigits > 2 && idx === safeDigits - 2 ? (
                    <span className="mt-1 text-[10px] font-bold text-blue-600 whitespace-nowrap">
                      Últimos 2
                    </span>
                  ) : safeDigits > 2 ? (
                    <span className="mt-1 text-[10px] text-transparent select-none">.</span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center sm:items-end gap-2">
            {isChecking ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Verificando {currentNumber}...
              </span>
            ) : liveStatus?.valid && liveStatus.available ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {currentNumber} disponible
              </span>
            ) : liveStatus ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-bold text-red-700">
                <AlertCircle className="h-3.5 w-3.5" />
                {liveStatus.reason ?? 'No disponible'}
              </span>
            ) : null}

            <button
              type="button"
              disabled={!canAddCurrent}
              onClick={() => addNumber(currentNumber)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar {currentNumber}
            </button>
          </div>
        </div>

        {/* Suggestions if taken */}
        {liveStatus && !liveStatus.available && liveStatus.suggestions.length > 0 ? (
          <div className="border-t pt-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-500">
              Disponibles terminados en {currentNumber.slice(-2)}:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {liveStatus.suggestions.map((sug) => {
                const already = selectedNumbers.includes(sug);
                return (
                  <button
                    key={sug}
                    type="button"
                    disabled={already || selectedNumbers.length >= maxSelectable}
                    onClick={() => addNumber(sug)}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                  >
                    + {sug}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Suffix search results */}
      {suffixResults !== null ? (
        <div className="rounded-xl border bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-700">
              Opciones disponibles terminadas en <span className="font-mono text-blue-700">{suffixSearched}</span>
            </p>
            <button
              type="button"
              onClick={() => setSuffixResults(null)}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              Cerrar
            </button>
          </div>
          {suffixResults.length === 0 ? (
            <p className="text-xs text-slate-500">
              No encontramos números disponibles terminados en {suffixSearched}. Probá con otra terminación.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {suffixResults.map((num) => {
                const already = selectedNumbers.includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    disabled={already || selectedNumbers.length >= maxSelectable}
                    onClick={() => addNumber(num)}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-40"
                  >
                    {already ? `${num} ✓` : `+ ${num}`}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {localError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {localError}
        </div>
      ) : null}

      {/* Selected numbers */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Tus números elegidos ({selectedNumbers.length} / {maxSelectable})
          </p>
          {selectedNumbers.length > 0 ? (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-xs font-semibold text-red-600 hover:text-red-700 dark:text-red-400"
            >
              Quitar todos
            </button>
          ) : null}
        </div>
        {selectedNumbers.length === 0 ? (
          <p className="text-xs text-slate-500">
            Agregá los números que querás con el selector o dejá que se asignen al azar.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {selectedNumbers.map((num) => (
              <span
                key={num}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1 font-mono text-xs font-bold text-white"
              >
                {num}
                <button
                  type="button"
                  aria-label={`Quitar ${num}`}
                  onClick={() => removeNumber(num)}
                  className="rounded-full hover:bg-white/20 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        {selectedNumbers.length > 0 && remainingSlots > 0 ? (
          <p className="text-[11px] text-slate-500">
            Modo híbrido: las {remainingSlots} ficha(s) restante(s) se completarán automáticamente al
            azar sin repetir.
          </p>
        ) : null}
      </div>
    </div>
  );
}
