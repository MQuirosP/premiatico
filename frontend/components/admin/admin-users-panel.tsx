'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AppSelect } from '@/components/ui/app-select';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api';
import { getAdminRoleLabel } from '@/lib/domain-constants';
import {
  createAdminUserRequest,
  listAdminUsersRequest,
  resetAdminUserPasswordRequest,
  updateAdminUserRequest,
  type AdminRole,
  type AdminUserRecord,
} from '@/services/admin-users';

interface AdminUsersPanelProps {
  currentAdminId: string;
}

export function AdminUsersPanel({ currentAdminId }: AdminUsersPanelProps) {
  const queryClient = useQueryClient();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('OPERATOR');
  const [commissionPercent, setCommissionPercent] = useState('10');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [pendingToggleUser, setPendingToggleUser] = useState<AdminUserRecord | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserRecord | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: listAdminUsersRequest,
  });

  const invalidateUsers = () => queryClient.invalidateQueries({ queryKey: ['admin-users'] });

  const createMutation = useMutation({
    mutationFn: createAdminUserRequest,
    onSuccess: (created) => {
      setShowCreateForm(false);
      setName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setRole('OPERATOR');
      setCommissionPercent('10');
      setErrorMsg(null);
      setStatusMsg(`${getAdminRoleLabel(created.role)} "${created.name}" creado correctamente.`);
      void invalidateUsers();
    },
    onError: (err) => {
      setStatusMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo crear el usuario');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: { role?: AdminRole; isActive?: boolean; defaultCommissionBps?: number };
    }) => updateAdminUserRequest(id, input),
    onSuccess: (updated) => {
      setErrorMsg(null);
      setStatusMsg(`Usuario "${updated.name}" actualizado.`);
      void invalidateUsers();
    },
    onError: (err) => {
      setStatusMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo actualizar el usuario');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      resetAdminUserPasswordRequest(id, newPassword),
    onSuccess: () => {
      setResetTarget(null);
      setResetPasswordInput('');
      setErrorMsg(null);
      setStatusMsg('Contraseña restablecida correctamente.');
    },
    onError: (err) => {
      setStatusMsg(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'No se pudo restablecer la contraseña');
    },
  });

  return (
    <section className="rounded-2xl border bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-blue-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">Usuarios administrativos</h2>
            <p className="text-xs text-slate-500">
              Creá operadores o super administradores y controlá su acceso al panel.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 active:scale-95 transition"
        >
          {showCreateForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showCreateForm ? 'Cancelar' : 'Nuevo usuario'}
        </button>
      </div>

      {errorMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {statusMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      ) : null}

      {showCreateForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsedPct = Number.parseFloat(commissionPercent);
            const defaultCommissionBps =
              role === 'SELLER' && Number.isFinite(parsedPct)
                ? Math.max(0, Math.min(10000, Math.round(parsedPct * 100)))
                : 0;
            createMutation.mutate({
              name: name.trim(),
              username: username.trim() || null,
              email: email.trim(),
              password,
              role,
              defaultCommissionBps,
            });
          }}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Nombre completo</label>
            <input
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Laura Gómez"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="laura@premiatico.com"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Usuario (opcional)</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="laura.gomez"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-700">Rol</label>
            <AppSelect
              value={role}
              onChange={(val) => setRole(val as AdminRole)}
              ariaLabel="Rol del usuario"
              options={[
                { value: 'OPERATOR', label: 'Operador (operación diaria)' },
                { value: 'SELLER', label: 'Vendedor (POS / comisiones)' },
                { value: 'SUPER_ADMIN', label: 'Super Admin (acceso total)' },
              ]}
            />
          </div>
          {role === 'SELLER' ? (
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Comisión por defecto (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={commissionPercent}
                onChange={(e) => setCommissionPercent(e.target.value)}
                placeholder="10"
                className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
              />
            </div>
          ) : null}
          <div className="space-y-1 sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Contraseña inicial
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
            >
              {createMutation.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {createMutation.isPending ? 'Creando...' : 'Crear usuario'}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="py-6 text-center text-xs text-slate-500">Cargando usuarios...</div>
      ) : (
        <div className="divide-y rounded-xl border border-slate-200 overflow-hidden">
          {users.map((u) => {
            const isSelf = u.id === currentAdminId;
            return (
              <div
                key={u.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between bg-white"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{u.name}</span>
                    {isSelf ? (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                        Vos
                      </span>
                    ) : null}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.role === 'SUPER_ADMIN'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {getAdminRoleLabel(u.role)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.isActive
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.isActive ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {u.email}
                    {u.username ? ` · @${u.username}` : ''}
                    {u.role === 'SELLER'
                      ? ` · Comisión ${(u.defaultCommissionBps / 100).toFixed(2)}%`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AppSelect
                    size="sm"
                    ariaLabel={`Rol de ${u.name}`}
                    disabled={isSelf || updateMutation.isPending}
                    value={u.role}
                    onChange={(val) =>
                      updateMutation.mutate({
                        id: u.id,
                        input: { role: val as AdminRole },
                      })
                    }
                    className="w-auto min-w-[130px]"
                    options={[
                      { value: 'OPERATOR', label: 'Operador' },
                      { value: 'SELLER', label: 'Vendedor' },
                      { value: 'SUPER_ADMIN', label: 'Super Admin' },
                    ]}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(u);
                      setResetPasswordInput('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Clave
                  </button>

                  <button
                    type="button"
                    disabled={isSelf || updateMutation.isPending}
                    onClick={() => setPendingToggleUser(u)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 active:scale-95 transition ${
                      u.isActive
                        ? 'bg-red-50 text-red-700 hover:bg-red-100'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {u.isActive ? (
                      <UserX className="h-3.5 w-3.5" />
                    ) : (
                      <UserCheck className="h-3.5 w-3.5" />
                    )}
                    {u.isActive ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingToggleUser)}
        title={pendingToggleUser?.isActive ? 'Desactivar usuario' : 'Activar usuario'}
        description={
          pendingToggleUser?.isActive
            ? `¿Seguro que querés desactivar la cuenta de "${pendingToggleUser?.name}"? No podrá iniciar sesión hasta reactivarse.`
            : `¿Querés reactivar la cuenta de "${pendingToggleUser?.name}"?`
        }
        confirmLabel={pendingToggleUser?.isActive ? 'Desactivar' : 'Activar'}
        variant={pendingToggleUser?.isActive ? 'danger' : 'primary'}
        isPending={updateMutation.isPending}
        onCancel={() => setPendingToggleUser(null)}
        onConfirm={() => {
          if (!pendingToggleUser) return;
          updateMutation.mutate(
            {
              id: pendingToggleUser.id,
              input: { isActive: !pendingToggleUser.isActive },
            },
            { onSettled: () => setPendingToggleUser(null) },
          );
        }}
      />

      {resetTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onClick={() => setResetTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Restablecer contraseña · {resetTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                resetPasswordMutation.mutate({
                  id: resetTarget.id,
                  newPassword: resetPasswordInput,
                });
              }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Nueva contraseña temporal
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetPasswordInput}
                  onChange={(e) => setResetPasswordInput(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 active:scale-95 transition"
                >
                  {resetPasswordMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Guardar nueva clave
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
