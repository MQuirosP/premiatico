'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  HelpCircle,
  LayoutGrid,
  MessageCircle,
  PackageSearch,
  Send,
  ShoppingCart,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { getPublicAccentTheme } from '@/lib/public-accent';
import {
  openWhatsappLink,
  resolveMoreOrders,
  resolveQuickOption,
  resolveUserInput,
  type BotAction,
  type BotMessage,
  type LookupMode,
  type QuickOptionId,
} from '@/lib/support-bot-engine';
import { getPublicSupportInfo } from '@/services/support';

const STORAGE_KEY = 'premiatico:support-chat:v1';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('es-CR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function createInitialMessages(): BotMessage[] {
  return [
    {
      id: 'welcome-1',
      sender: 'bot',
      text:
        '¡Hola! Soy el Asistente de Premiático.\n\n' +
        'Elegí una opción rápida en "Opciones" o escribí tu correo / teléfono (8 dígitos) para consultar tus fichas y pedidos.',
      timestamp: formatTimeNow(),
    },
  ];
}

function isHiddenRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/vendedor')
  );
}

interface QuickButtonConfig {
  id: QuickOptionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  fullWidth?: boolean;
  variant?: 'default' | 'whatsapp';
}

const QUICK_OPTIONS: QuickButtonConfig[] = [
  { id: 'how_it_works', label: 'Cómo funciona', icon: HelpCircle, fullWidth: true },
  {
    id: 'upload_proof_issue',
    label: 'No pude subir el comprobante',
    icon: Upload,
    fullWidth: true,
  },
  { id: 'my_fichas', label: 'Mis fichas', icon: Ticket },
  { id: 'order_status', label: 'Estado pedido', icon: PackageSearch },
  { id: 'active_campaigns', label: 'Campañas activas', icon: Sparkles },
  { id: 'draw_and_progress', label: 'Fecha y avance', icon: CalendarClock },
  { id: 'how_to_pay', label: 'Cómo pagar', icon: CreditCard },
  { id: 'my_payment_and_fichas', label: 'Mi pago y fichas', icon: CheckCircle2 },
  { id: 'how_to_buy', label: 'Cómo comprar', icon: ShoppingCart },
  {
    id: 'talk_to_human',
    label: 'Hablar con humano',
    icon: UserRound,
    variant: 'whatsapp',
  },
];

const NUDGE_STORAGE_KEY = 'premiatico_bot_nudge_dismissed';

export function SupportBotWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isDrawerMounted, setIsDrawerMounted] = useState(false);
  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [showNudge, setShowNudge] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const { data: supportInfo } = useQuery({
    queryKey: ['public-support-info'],
    queryFn: getPublicSupportInfo,
  });
  const accent = getPublicAccentTheme(supportInfo?.publicAccentTheme);
  const [messages, setMessages] = useState<BotMessage[]>(createInitialMessages);
  const [lookupMode, setLookupMode] = useState<LookupMode>(null);
  const [inputValue, setInputValue] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          messages?: BotMessage[];
          lookupMode?: LookupMode;
        };
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          setMessages(parsed.messages);
        }
        if (parsed.lookupMode !== undefined) {
          setLookupMode(parsed.lookupMode);
        }
      }
    } catch {
      // Ignore storage parse errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ messages: messages.slice(-30), lookupMode }),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [hydrated, messages, lookupMode]);

  useEffect(() => {
    if (isOpen && !showOptions) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, showOptions, messages.length, isBusy]);

  useEffect(() => {
    if (!hydrated || isOpen || isHiddenRoute(pathname)) {
      setShowNudge(false);
      return;
    }
    try {
      if (sessionStorage.getItem(NUDGE_STORAGE_KEY) === '1') return;
    } catch {
      // Ignore storage read errors
    }
    const timer = window.setTimeout(() => {
      setShowNudge(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [hydrated, isOpen, pathname]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (isHiddenRoute(pathname)) {
    return null;
  }

  function appendMessages(
    newMsgs: Array<{ sender: 'bot' | 'user'; text: string; actions?: BotAction[] }>,
  ) {
    const now = formatTimeNow();
    setMessages((prev) => [
      ...prev,
      ...newMsgs.map((m, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        sender: m.sender,
        text: m.text,
        timestamp: now,
        actions: m.actions,
      })),
    ]);
  }

  async function handleQuickOption(option: QuickButtonConfig) {
    if (isBusy) return;
    setShowOptions(false);
    appendMessages([{ sender: 'user', text: option.label }]);
    setIsBusy(true);
    try {
      const currentUrl =
        typeof window !== 'undefined' ? window.location.href : undefined;
      const resolution = await resolveQuickOption(option.id, currentUrl);
      setLookupMode(resolution.nextLookupMode ?? null);
      appendMessages(resolution.messages);
    } catch {
      appendMessages([
        {
          sender: 'bot',
          text: 'Tuvimos un problema al consultar esa información. Podés intentar de nuevo o escribirnos por WhatsApp.',
        },
      ]);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isBusy) return;

    setInputValue('');
    setShowOptions(false);
    appendMessages([{ sender: 'user', text: trimmed }]);
    setIsBusy(true);
    try {
      const currentUrl =
        typeof window !== 'undefined' ? window.location.href : undefined;
      const resolution = await resolveUserInput(trimmed, lookupMode, currentUrl);
      if (resolution.nextLookupMode !== undefined) {
        setLookupMode(resolution.nextLookupMode);
      }
      appendMessages(resolution.messages);
    } catch {
      appendMessages([
        {
          sender: 'bot',
          text: 'No pudimos procesar tu consulta en este momento. Intentá de nuevo en unos segundos.',
        },
      ]);
    } finally {
      setIsBusy(false);
    }
  }

  function handleClearChat() {
    setMessages(createInitialMessages());
    setLookupMode(null);
    setShowOptions(false);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      setTimeout(() => setCopiedText(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleShowMoreOrders(action: BotAction) {
    if (isBusy || !action.identifier || action.offset === undefined) return;
    setIsBusy(true);
    try {
      const resolution = await resolveMoreOrders(
        action.identifier,
        action.lookupMode ?? 'order_status',
        action.offset,
      );
      appendMessages(resolution.messages);
    } catch {
      appendMessages([
        {
          sender: 'bot',
          text: 'No pudimos cargar más pedidos en este momento. Intentá nuevamente.',
        },
      ]);
    } finally {
      setIsBusy(false);
    }
  }

  const dismissNudge = () => {
    setShowNudge(false);
    try {
      sessionStorage.setItem(NUDGE_STORAGE_KEY, '1');
    } catch {
      // Ignore storage write errors
    }
  };

  const openAssistant = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    dismissNudge();
    setIsOpen(true);
    setIsDrawerMounted(true);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setIsDrawerVisible(true);
      });
    });
  };

  const closeAssistant = () => {
    setIsDrawerVisible(false);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsDrawerMounted(false);
      setIsOpen(false);
      closeTimerRef.current = null;
    }, 170);
  };

  return (
    <div className="fixed bottom-20 right-4 z-50 sm:bottom-20 sm:right-6 flex flex-col items-end gap-2">
      {!isDrawerMounted ? (
        <>
          {showNudge ? (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-3 py-2 text-xs text-slate-100 shadow-xl shadow-black/40 backdrop-blur transition-all duration-200 motion-reduce:transition-none">
              <button
                type="button"
                onClick={openAssistant}
                className="text-left font-medium hover:text-amber-300 transition-colors"
              >
                ¿Consultás tus fichas o cómo pagar?
              </button>
              <button
                type="button"
                onClick={dismissNudge}
                aria-label="Cerrar sugerencia"
                className="rounded-md p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={openAssistant}
            aria-label="Abrir asistente de consultas rápidas"
            className={`group flex items-center gap-2.5 rounded-full border pl-2 pr-4 py-2 text-left text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-95 motion-reduce:transition-none ${accent.assistantTrigger}`}
          >
            <span
              className={`relative flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/90 ring-1 ${accent.assistantAvatar.split(' ').filter((c) => c.startsWith('text-') || c.startsWith('ring-')).join(' ')}`}
            >
              <Sparkles className="h-4 w-4" />
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-slate-950 bg-emerald-400" />
              </span>
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-tight">Asistente</span>
              <span className={`hidden sm:block text-[10px] font-medium ${accent.heroMutedText}`}>
                Fichas y ayuda
              </span>
            </span>
          </button>
        </>
      ) : (
        <section
          aria-label="Asistente Premiático"
          className={`flex h-[520px] max-h-[calc(100vh-6rem)] w-[calc(100vw-2rem)] origin-bottom-right flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-2xl shadow-black/60 transition-all duration-200 ease-out motion-reduce:transition-none sm:w-[375px] ${
            isDrawerVisible
              ? 'opacity-100 scale-100 translate-y-0'
              : 'opacity-0 scale-95 translate-y-3 pointer-events-none'
          }`}
        >
          {/* Header */}
          <header className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/90 px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br shadow ring-1 ${accent.assistantAvatar}`}
              >
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold leading-tight text-white">
                  Asistente Premiático
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  En línea
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowOptions((v) => !v)}
                aria-label={showOptions ? 'Ocultar opciones' : 'Ver opciones rápidas'}
                title={showOptions ? 'Ocultar opciones' : 'Ver opciones rápidas'}
                className={`rounded-lg p-1.5 transition ${
                  showOptions
                    ? 'border border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                aria-label="Borrar chat"
                title="Borrar chat"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closeAssistant}
                aria-label="Cerrar asistente"
                title="Cerrar"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Body */}
          <div className="relative flex-1 overflow-y-auto px-3.5 py-3">
            {showOptions ? (
              <div className="space-y-2 pb-2">
                <div className="grid grid-cols-2 gap-2">
                  {QUICK_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const isWhatsapp = opt.variant === 'whatsapp';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void handleQuickOption(opt)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                          opt.fullWidth ? 'col-span-2' : ''
                        } ${
                          isWhatsapp
                            ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-900/40'
                            : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-blue-500/50 hover:bg-slate-800/90'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isWhatsapp ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <span className="leading-snug">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleClearChat}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400 hover:bg-rose-900/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Borrar chat
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isUser
                            ? 'rounded-br-sm bg-blue-600 font-medium text-white'
                            : 'rounded-bl-sm border border-slate-800 bg-slate-900 text-slate-200'
                        }`}
                      >
                        {msg.text}

                        {msg.actions && msg.actions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.actions.map((action, idx) => {
                              if (action.type === 'copy' && action.copyText) {
                                const isCopied = copiedText === action.copyText;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => void handleCopy(action.copyText!)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 transition hover:border-blue-500 hover:bg-slate-700"
                                  >
                                    {isCopied ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3 text-amber-400" />
                                    )}
                                    {isCopied ? 'Copiado' : action.label}
                                  </button>
                                );
                              }

                              if (action.type === 'whatsapp' && action.href) {
                                return (
                                  <a
                                    key={idx}
                                    href={action.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      openWhatsappLink(action.href!);
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/60 bg-emerald-600/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-600/30"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    {action.label}
                                  </a>
                                );
                              }

                              if (action.type === 'show_more_orders') {
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleShowMoreOrders(action)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/60 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                                  >
                                    {action.label}
                                  </button>
                                );
                              }

                              if (action.href) {
                                return (
                                  <Link
                                    key={idx}
                                    href={action.href}
                                    onClick={closeAssistant}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/50 bg-blue-600/20 px-2.5 py-1.5 text-[11px] font-semibold text-blue-300 transition hover:bg-blue-600/30"
                                  >
                                    {action.label}
                                  </Link>
                                );
                              }

                              return null;
                            })}
                          </div>
                        )}
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-slate-500">
                        {msg.timestamp}
                      </span>
                    </div>
                  );
                })}

                {isBusy && (
                  <div className="flex items-start">
                    <div className="rounded-2xl rounded-bl-sm border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs text-slate-400">
                      Consultando…
                    </div>
                  </div>
                )}
                <div ref={scrollEndRef} />
              </div>
            )}
          </div>

          {/* Contextual helper banner */}
          {lookupMode && (
            <div className="mx-3 mb-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-1.5 text-[11px] font-medium text-amber-200">
              Escribí tu email o teléfono abajo y pulsá enviar.
            </div>
          )}

          {/* Footer / Input */}
          <form
            onSubmit={(e) => void handleSend(e)}
            className="flex items-center gap-2 border-t border-slate-800 bg-slate-900/80 p-2.5"
          >
            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                showOptions
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{showOptions ? 'Ocultar' : 'Opciones'}</span>
              {showOptions ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronUp className="h-3 w-3" />
              )}
            </button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="correo@gmail.com o 8888..."
              disabled={isBusy}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={isBusy || !inputValue.trim()}
              aria-label="Enviar consulta"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
