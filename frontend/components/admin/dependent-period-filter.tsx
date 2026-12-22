'use client';

import { RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { AppSelect } from '@/components/ui/app-select';
import { PremiumDatePicker } from '@/components/ui/premium-date-time-picker';

export interface DependentFilterCampaignOption {
  id: string;
  title: string;
  status?: string;
  accountingClosed?: boolean;
}

export interface DependentFilterSellerOption {
  id: string;
  name: string;
  isActive?: boolean;
}

interface DependentPeriodFilterProps {
  campaigns?: DependentFilterCampaignOption[];
  campaignId?: string;
  onCampaignChange?: (id: string) => void;
  campaignLabel?: string;
  campaignPlaceholder?: string;
  sellers?: DependentFilterSellerOption[];
  sellerId?: string;
  onSellerChange?: (id: string) => void;
  sellerLabel?: string;
  sellerPlaceholder?: string;
  fromDate: string;
  toDate: string;
  onFromDateChange: (val: string) => void;
  onToDateChange: (val: string) => void;
  requireContextForDates?: boolean;
  onClear?: () => void;
}

const CAMPAIGN_STATUS_TAG: Record<string, string> = {
  ACTIVE: 'Activa',
  CLOSED: 'Cerrada',
  COMPLETED: 'Completada',
  PAUSED: 'Pausada',
  DRAFT: 'Borrador',
};

export function DependentPeriodFilter({
  campaigns,
  campaignId = '',
  onCampaignChange,
  campaignLabel = 'Campaña',
  campaignPlaceholder = 'Seleccionar campaña...',
  sellers,
  sellerId = '',
  onSellerChange,
  sellerLabel = 'Vendedor',
  sellerPlaceholder = 'Seleccionar vendedor...',
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  requireContextForDates = true,
  onClear,
}: DependentPeriodFilterProps) {
  const hasContext = Boolean(campaignId || sellerId);
  const canFilterDates = !requireContextForDates || hasContext;
  const hasAnyFilter = Boolean(campaignId || sellerId || fromDate || toDate);

  useEffect(() => {
    if (requireContextForDates && !hasContext && (fromDate || toDate)) {
      onFromDateChange('');
      onToDateChange('');
    }
  }, [requireContextForDates, hasContext, fromDate, toDate, onFromDateChange, onToDateChange]);

  const handleClear = () => {
    onCampaignChange?.('');
    onSellerChange?.('');
    onFromDateChange('');
    onToDateChange('');
    onClear?.();
  };

  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
        {campaigns && onCampaignChange ? (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              {campaignLabel}
            </label>
            <AppSelect
              value={campaignId}
              onChange={onCampaignChange}
              ariaLabel={campaignLabel}
              searchable={campaigns.length > 5}
              searchPlaceholder="Buscar campaña..."
              options={[
                { value: '', label: campaignPlaceholder },
                ...campaigns.map((c) => {
                  const statusText = c.status
                    ? (CAMPAIGN_STATUS_TAG[c.status] ?? c.status)
                    : '';
                  const hint = c.accountingClosed
                    ? statusText
                      ? `${statusText} · Cerrada`
                      : 'Cerrada'
                    : statusText || undefined;
                  return {
                    value: c.id,
                    label: c.title,
                    ...(hint ? { hint } : {}),
                  };
                }),
              ]}
            />
          </div>
        ) : null}

        {sellers && onSellerChange ? (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              {sellerLabel}
            </label>
            <AppSelect
              value={sellerId}
              onChange={onSellerChange}
              ariaLabel={sellerLabel}
              searchable={sellers.length > 5}
              searchPlaceholder="Buscar vendedor..."
              options={[
                { value: '', label: sellerPlaceholder },
                ...sellers.map((s) => ({
                  value: s.id,
                  label: s.name,
                  ...(s.isActive === false ? { hint: 'Bloqueado' } : {}),
                })),
              ]}
            />
          </div>
        ) : null}

        <div className={canFilterDates ? '' : 'opacity-50 pointer-events-none select-none'}>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            Desde
          </label>
          <PremiumDatePicker
            value={fromDate}
            onChange={onFromDateChange}
            placeholder="Desde fecha"
          />
        </div>

        <div className="flex items-end gap-2">
          <div className={`flex-1 ${canFilterDates ? '' : 'opacity-50 pointer-events-none select-none'}`}>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Hasta
            </label>
            <PremiumDatePicker
              value={toDate}
              onChange={onToDateChange}
              placeholder="Hasta fecha"
            />
          </div>

          {hasAnyFilter ? (
            <button
              type="button"
              onClick={handleClear}
              title="Limpiar filtros"
              className="h-10 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Limpiar
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
