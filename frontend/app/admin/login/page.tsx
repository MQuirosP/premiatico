'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError } from '@/lib/api';
import { loginAdminRequest } from '@/services/auth';

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Ingresá tu usuario o correo'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const PREVIEW_FICHAS = ['04192', '18734', '52091', '79410'] as const;

export default function AdminLoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const loginMutation = useMutation({
    mutationFn: loginAdminRequest,
    onSuccess: (res) => {
      if (res.admin.role === 'SELLER') {
        router.replace('/admin/vender');
      } else {
        router.replace('/admin');
      }
    },
  });

  const onSubmit = (values: LoginFormValues) => {
    loginMutation.mutate(values);
  };

  const errorMessage =
    loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : loginMutation.error
        ? 'No se pudo iniciar sesión'
        : null;

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-slate-100 px-4 py-8 sm:px-6 dark:bg-[#060A14]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(rgba(148, 163, 184, 0.28) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[520px] w-[780px] rounded-full bg-blue-600/10 blur-3xl dark:bg-blue-600/15"
      />

      <div className="relative z-10 w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl grid lg:grid-cols-[1.08fr_0.92fr] dark:border-slate-800 dark:bg-[#0B1220]">
        {/* Escenario de marca Premiático (Desktop) */}
        <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#090F1D] p-10 text-white border-r border-slate-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl"
          />

          <div className="relative z-10 flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <Sparkles className="h-5 w-5 text-amber-400" />
            <span>Premiático</span>
          </div>

          <div className="relative z-10 space-y-6 my-8">
            <div className="space-y-2.5">
              <h1 className="text-2xl xl:text-3xl font-extrabold leading-tight tracking-tight text-white">
                Control operativo de campañas, sorteos y caja
              </h1>
              <p className="text-sm leading-relaxed text-slate-300">
                Administrá pases digitales, validá pagos SINPE Móvil y conciliá liquidaciones por vendedor desde un solo lugar.
              </p>
            </div>

            {/* Pase Digital de Control perforado */}
            <div className="relative rounded-2xl border border-slate-700/80 bg-slate-900/95 p-5 shadow-xl">
              <div className="flex items-center justify-between gap-2 pb-3.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Ticket className="h-4 w-4 text-amber-400" />
                  <span>Pase Digital de Control</span>
                </div>
                <span className="font-mono text-xs text-slate-400">PRM-ACCESS</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {PREVIEW_FICHAS.map((num) => (
                  <div
                    key={num}
                    className="rounded-xl border border-slate-800 bg-[#070B14] px-3 py-2 text-center font-mono text-sm font-bold tracking-widest text-slate-100 tabular-nums"
                  >
                    {num}
                  </div>
                ))}
              </div>

              {/* Muescas perforadas laterales */}
              <div className="relative my-4 flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute -left-[30px] h-5 w-5 rounded-full border-r border-slate-700/80 bg-[#090F1D]"
                />
                <div className="w-full border-t border-dashed border-slate-700" />
                <span
                  aria-hidden="true"
                  className="absolute -right-[30px] h-5 w-5 rounded-full border-l border-slate-700/80 bg-[#090F1D]"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Sesión protegida por rol</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Acceso verificado
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al portal público
            </Link>
          </div>
        </aside>

        {/* Columna del formulario */}
        <main className="flex flex-col justify-between p-6 sm:p-10">
        {/* Cabecera compacta móvil */}
        <div className="flex items-center justify-between lg:hidden">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white"
          >
            <Sparkles className="h-5 w-5 text-amber-500" />
            <span>Premiático</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Portal
          </Link>
        </div>

        <div className="my-auto mx-auto w-full max-w-sm py-8 lg:py-0">
          <div className="space-y-1.5 mb-7">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Iniciar sesión
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Ingresá con tu usuario o correo para acceder a tu panel.
            </p>
          </div>

          {errorMessage ? (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label
                htmlFor="identifier"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Usuario o correo electrónico
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                placeholder="usuario o correo@premiatico.com"
                {...register('identifier')}
              />
              {errors.identifier ? (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  {errors.identifier.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 pr-11 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="••••••••"
                  {...register('password')}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password ? (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="mt-2 h-11 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60 transition"
            >
              {loginMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              {loginMutation.isPending ? 'Verificando...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>

        <p className="text-center lg:text-left text-xs text-slate-400 dark:text-slate-500">
          Acceso exclusivo para administradores, operadores y vendedores autorizados.
        </p>
      </main>
      </div>
    </div>
  );
}
