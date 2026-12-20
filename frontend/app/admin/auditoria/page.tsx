'use client';

import { FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AuditLogPanel } from '@/components/admin/audit-log-panel';
import { ReportsPanel } from '@/components/admin/reports-panel';

type AuditSectionTab = 'AUDIT' | 'REPORTS';

function AdminAuditoriaInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab: AuditSectionTab =
    searchParams.get('tab') === 'AUDIT' ? 'AUDIT' : 'REPORTS';

  const setTab = (tab: AuditSectionTab) => {
    router.replace(tab === 'AUDIT' ? '/admin/auditoria?tab=AUDIT' : '/admin/auditoria');
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={ShieldAlert}
        title="Auditoría y Reportes"
        subtitle="Reportes contables, conciliación, estado de cuenta de vendedores y bitácora de auditoría."
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('REPORTS')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
            activeTab === 'REPORTS'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
          Reportes Contables y Vendedores
        </button>
        <button
          type="button"
          onClick={() => setTab('AUDIT')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
            activeTab === 'AUDIT'
              ? 'bg-slate-900 text-white shadow-sm dark:bg-blue-600'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          Auditoría
        </button>
      </div>

      {activeTab === 'AUDIT' ? <AuditLogPanel /> : <ReportsPanel />}
    </div>
  );
}

export default function AdminAuditoriaPage() {
  return (
    <Suspense fallback={null}>
      <AdminAuditoriaInner />
    </Suspense>
  );
}
