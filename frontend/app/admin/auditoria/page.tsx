'use client';

import { Server } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AuditLogPanel } from '@/components/admin/audit-log-panel';

function AdminRegistrosInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get('tab');

  useEffect(() => {
    if (tabParam === 'REPORTS') {
      router.replace('/admin/finanzas?tab=reportes');
    }
  }, [tabParam, router]);

  if (tabParam === 'REPORTS') {
    return null;
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Server}
        title="Registros del sistema"
        subtitle="Bitácora técnica y operativa de eventos registrados en el servidor."
      />
      <AuditLogPanel />
    </div>
  );
}

export default function AdminAuditoriaPage() {
  return (
    <Suspense fallback={null}>
      <AdminRegistrosInner />
    </Suspense>
  );
}
