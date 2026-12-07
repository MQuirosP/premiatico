'use client';

import {
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const MONTH_NAMES_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const WEEKDAYS_CR = ['L', 'K', 'M', 'J', 'V', 'S', 'D'];
const SHORT_DAYS_ES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const QUICK_TIMES_CR: Array<{ label: string; value24: string }> = [
  { label: '12:55 p. m.', value24: '12:55' },
  { label: '4:30 p. m.', value24: '16:30' },
  { label: '7:30 p. m.', value24: '19:30' },
  { label: '8:00 p. m.', value24: '20:00' },
  { label: '11:59 p. m.', value24: '23:59' },
];

const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, idx) =>
  String(idx * 5).padStart(2, '0'),
);

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, month0: number, day: number): string {
  return `${year}-${pad2(month0 + 1)}-${pad2(day)}`;
}

function parseIsoDate(dateStr: string): { year: number; month0: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month0 = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month0 < 0 || month0 > 11 || day < 1 || day > 31) return null;
  return { year, month0, day };
}

function parseTime24(timeStr: string): { hour24: number; minute: number } | null {
  const m = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!m) return null;
  const hour24 = Number(m[1]);
  const minute = Number(m[2]);
  if (hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) return null;
  return { hour24, minute };
}

function formatTime12Label(time24: string): string {
  const parsed = parseTime24(time24);
  if (!parsed) return time24;
  const period = parsed.hour24 >= 12 ? 'p. m.' : 'a. m.';
  const h12 = parsed.hour24 % 12 === 0 ? 12 : parsed.hour24 % 12;
  return `${h12}:${pad2(parsed.minute)} ${period}`;
}

function formatDateLabel(dateStr: string): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return dateStr;
  const d = new Date(parsed.year, parsed.month0, parsed.day);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${SHORT_DAYS_ES[d.getDay()]} ${parsed.day} ${SHORT_MONTHS_ES[parsed.month0]} ${parsed.year}`;
}

function to12Parts(hour24: number): { hour12: number; period: 'AM' | 'PM' } {
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour12, period };
}

function to24Hour(hour12: number, period: 'AM' | 'PM'): number {
  if (period === 'AM') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function getTomorrowIso(): string {
  const now = new Date();
  now.setDate(now.getDate() + 1);
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

interface BasePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  label?: string;
}

interface CoreModalProps {
  mode: 'date' | 'time' | 'datetime';
  open: boolean;
  title: string;
  dateValue: string;
  timeValue: string;
  onClose: () => void;
  onConfirm: (nextDate: string, nextTime: string) => void;
}

function PickerDialog({
  mode,
  open,
  title,
  dateValue,
  timeValue,
  onClose,
  onConfirm,
}: CoreModalProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const initialDate = parseIsoDate(dateValue) ?? parseIsoDate(todayIso)!;
  const initialTime = parseTime24(timeValue) ?? { hour24: 19, minute: 30 };

  const [draftDate, setDraftDate] = useState<string>(
    parseIsoDate(dateValue) ? dateValue : todayIso,
  );
  const [viewYear, setViewYear] = useState<number>(initialDate.year);
  const [viewMonth0, setViewMonth0] = useState<number>(initialDate.month0);
  const [hour24, setHour24] = useState<number>(initialTime.hour24);
  const [minute, setMinute] = useState<number>(initialTime.minute);

  useEffect(() => {
    if (!open) return;
    const d = parseIsoDate(dateValue) ?? parseIsoDate(getTodayIso())!;
    setDraftDate(toIsoDate(d.year, d.month0, d.day));
    setViewYear(d.year);
    setViewMonth0(d.month0);

    const t = parseTime24(timeValue) ?? { hour24: 19, minute: 30 };
    setHour24(t.hour24);
    setMinute(t.minute);
  }, [open, dateValue, timeValue]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth0, 1);
    const daysInMonth = new Date(viewYear, viewMonth0 + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, iso: toIsoDate(viewYear, viewMonth0, day) });
    }
    return cells;
  }, [viewYear, viewMonth0]);

  if (!open) return null;

  const { hour12, period } = to12Parts(hour24);
  const draftTime24 = `${pad2(hour24)}:${pad2(minute)}`;

  const minuteOptions = MINUTE_OPTIONS.includes(pad2(minute))
    ? MINUTE_OPTIONS
    : [...MINUTE_OPTIONS, pad2(minute)].sort();

  function prevMonth() {
    if (viewMonth0 === 0) {
      setViewYear((y) => y - 1);
      setViewMonth0(11);
    } else {
      setViewMonth0((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth0 === 11) {
      setViewYear((y) => y + 1);
      setViewMonth0(0);
    } else {
      setViewMonth0((m) => m + 1);
    }
  }

  function selectQuickDay(iso: string) {
    setDraftDate(iso);
    const p = parseIsoDate(iso);
    if (p) {
      setViewYear(p.year);
      setViewMonth0(p.month0);
    }
    if (mode === 'date') {
      onConfirm(iso, draftTime24);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              {title}
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {mode === 'date'
                ? formatDateLabel(draftDate)
                : mode === 'time'
                  ? formatTime12Label(draftTime24)
                  : `${formatDateLabel(draftDate)} · ${formatTime12Label(draftTime24)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 touch-manipulation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {mode !== 'time' ? (
            <div className="space-y-3">
              {/* Quick date pills & month nav */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectQuickDay(todayIso)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition touch-manipulation ${
                      draftDate === todayIso
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => selectQuickDay(getTomorrowIso())}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition touch-manipulation ${
                      draftDate === getTomorrowIso()
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    Mañana
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={prevMonth}
                    aria-label="Mes anterior"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 touch-manipulation"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="min-w-[118px] text-center text-xs font-bold text-slate-800 dark:text-slate-100">
                    {MONTH_NAMES_ES[viewMonth0]} {viewYear}
                  </span>
                  <button
                    type="button"
                    onClick={nextMonth}
                    aria-label="Mes siguiente"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 touch-manipulation"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Weekday headers */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS_CR.map((wd) => (
                  <span
                    key={wd}
                    className="py-1 text-[11px] font-bold text-slate-400 dark:text-slate-500"
                  >
                    {wd}
                  </span>
                ))}
              </div>

              {/* Calendar grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-10" />;
                  }
                  const isSelected = cell.iso === draftDate;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => {
                        setDraftDate(cell.iso);
                        if (mode === 'date') {
                          onConfirm(cell.iso, draftTime24);
                        }
                      }}
                      className={`flex h-10 items-center justify-center rounded-xl text-sm font-semibold transition touch-manipulation ${
                        isSelected
                          ? 'bg-blue-600 text-white shadow-sm'
                          : isToday
                            ? 'border border-blue-400/70 bg-blue-50/70 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {mode !== 'date' ? (
            <div
              className={`space-y-3 ${
                mode === 'datetime' ? 'border-t border-slate-200 pt-4 dark:border-slate-800' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Hora (Costa Rica)
                </span>
                <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {formatTime12Label(draftTime24)}
                </span>
              </div>

              {/* Hour / Minute / AM-PM controls (16px font on mobile prevents iOS Safari auto-zoom) */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Hora</label>
                  <select
                    value={hour12}
                    onChange={(e) => setHour24(to24Hour(Number(e.target.value), period))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-base sm:text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 touch-manipulation"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                      <option key={h} value={h}>
                        {pad2(h)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Minutos</label>
                  <select
                    value={pad2(minute)}
                    onChange={(e) => setMinute(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-base sm:text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 touch-manipulation"
                  >
                    {minuteOptions.map((m) => (
                      <option key={m} value={m}>
                        :{m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Jornada</label>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setHour24(to24Hour(hour12, 'AM'))}
                      className={`rounded-lg py-1.5 text-xs font-bold transition touch-manipulation ${
                        period === 'AM'
                          ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => setHour24(to24Hour(hour12, 'PM'))}
                      className={`rounded-lg py-1.5 text-xs font-bold transition touch-manipulation ${
                        period === 'PM'
                          ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      PM
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick CR draw times */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_TIMES_CR.map((preset) => {
                  const active = draftTime24 === preset.value24;
                  return (
                    <button
                      key={preset.value24}
                      type="button"
                      onClick={() => {
                        const parsed = parseTime24(preset.value24);
                        if (parsed) {
                          setHour24(parsed.hour24);
                          setMinute(parsed.minute);
                        }
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition touch-manipulation ${
                        active
                          ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 touch-manipulation"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(draftDate, draftTime24)}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 touch-manipulation"
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}

export function PremiumDatePicker({
  value,
  onChange,
  placeholder = 'Elegir fecha',
  disabled = false,
  required = false,
  className = '',
  label = 'Seleccionar fecha',
}: BasePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className={`relative flex items-center ${className}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-base sm:text-sm transition hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500 touch-manipulation"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Calendar className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span
              className={`truncate ${
                value
                  ? 'font-medium text-slate-900 dark:text-slate-100'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {value ? formatDateLabel(value) : placeholder}
            </span>
          </span>
          {!required && value && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Limpiar fecha"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </button>
      </div>

      <PickerDialog
        mode="date"
        open={open}
        title={label}
        dateValue={value}
        timeValue="19:30"
        onClose={() => setOpen(false)}
        onConfirm={(nextDate) => {
          onChange(nextDate);
          setOpen(false);
        }}
      />
    </>
  );
}

export function PremiumTimePicker({
  value,
  onChange,
  placeholder = 'Elegir hora',
  disabled = false,
  required = false,
  className = '',
  label = 'Seleccionar hora',
}: BasePickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className={`relative flex items-center ${className}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-base sm:text-sm transition hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500 touch-manipulation"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Clock className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span
              className={`truncate ${
                value
                  ? 'font-medium text-slate-900 dark:text-slate-100'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {value ? formatTime12Label(value) : placeholder}
            </span>
          </span>
          {!required && value && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Limpiar hora"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </button>
      </div>

      <PickerDialog
        mode="time"
        open={open}
        title={label}
        dateValue={getTodayIso()}
        timeValue={value || '19:30'}
        onClose={() => setOpen(false)}
        onConfirm={(_nextDate, nextTime) => {
          onChange(nextTime);
          setOpen(false);
        }}
      />
    </>
  );
}

export function PremiumDateTimePicker({
  value,
  onChange,
  placeholder = 'Elegir fecha y hora',
  disabled = false,
  required = false,
  className = '',
  label = 'Seleccionar fecha y hora',
}: BasePickerProps) {
  const [open, setOpen] = useState(false);

  const [datePart, timePart] = value ? value.split('T') : ['', ''];
  const displayLabel =
    datePart && timePart
      ? `${formatDateLabel(datePart)} · ${formatTime12Label(timePart.slice(0, 5))}`
      : '';

  return (
    <>
      <div className={`relative flex items-center ${className}`}>
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-base sm:text-sm transition hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-500 touch-manipulation"
        >
          <span className="flex items-center gap-2 min-w-0">
            <CalendarClock className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span
              className={`truncate ${
                displayLabel
                  ? 'font-medium text-slate-900 dark:text-slate-100'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {displayLabel || placeholder}
            </span>
          </span>
          {!required && value && !disabled ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Limpiar fecha y hora"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </button>
      </div>

      <PickerDialog
        mode="datetime"
        open={open}
        title={label}
        dateValue={datePart || getTodayIso()}
        timeValue={(timePart || '19:30').slice(0, 5)}
        onClose={() => setOpen(false)}
        onConfirm={(nextDate, nextTime) => {
          onChange(`${nextDate}T${nextTime}`);
          setOpen(false);
        }}
      />
    </>
  );
}
