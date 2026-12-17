import type { CampaignProgress } from '@/types/campaign';

function getQualitativeAvailabilityLabel(soldPercentage: number): string {
  if (soldPercentage >= 80) return '¡Últimas fichas!';
  if (soldPercentage >= 50) return '¡Avanzando rápido!';
  return 'Participación abierta';
}

export function CampaignProgressBar({
  progress,
  showAvailable = false,
}: {
  progress: CampaignProgress;
  showAvailable?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, progress.soldPercentage));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-blue-700">{Math.round(clamped)} % vendido</span>
        {showAvailable ? (
          <span
            className={
              clamped >= 80
                ? 'text-amber-600 font-bold'
                : clamped >= 50
                  ? 'text-emerald-600'
                  : 'text-slate-500'
            }
          >
            {getQualitativeAvailabilityLabel(clamped)}
          </span>
        ) : null}
      </div>
      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-amber-500 transition-all duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
