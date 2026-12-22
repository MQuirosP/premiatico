'use client';

import { Tag } from 'lucide-react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { CategoryCatalogPanel } from '@/components/admin/category-catalog-panel';

export default function AdminCategoriasPage() {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={Tag}
        title="Categorías de campañas"
        subtitle="Estandarizá las categorías disponibles al crear o editar campañas."
      />
      <CategoryCatalogPanel />
    </div>
  );
}
