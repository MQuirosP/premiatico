'use client';

import { useMutation } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { changeAdminPasswordRequest } from '@/services/auth';

export function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: changeAdminPasswordRequest,
    onSuccess: (res) => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg(null);
      setSuccessMsg(res.message || 'Contraseña actualizada correctamente.');
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo actualizar la contraseña');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Las contraseñas nuevas no coinciden.');
      return;
    }
    mutation.mutate({ currentPassword, newPassword });
  };

  return (
    <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2 border-b pb-3">
        <KeyRound className="h-4 w-4 text-blue-600" />
        <div>
          <h2 className="text-base font-bold text-slate-900">Mi contraseña</h2>
          <p className="text-xs text-slate-500">
            Actualizá tu contraseña de acceso al panel administrativo.
          </p>
        </div>
      </div>

      {errorMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Contraseña actual</label>
          <input
            type="password"
            required
            minLength={8}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="••••••••"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Nueva contraseña</label>
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="Mínimo 8 caracteres"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-700">Confirmar nueva</label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm"
            placeholder="Repetí la nueva contraseña"
          />
        </div>
        <div className="sm:col-span-3 flex justify-end">
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 active:scale-95 transition dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {mutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {mutation.isPending ? 'Actualizando...' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
    </section>
  );
}
