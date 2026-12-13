import { AlertTriangle, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { ProjectAISummaryDTO, ProjectHealthStatus } from '@shared/types';

interface AISummaryBannerProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  summary: ProjectAISummaryDTO | null;
  onClose: () => void;
  onRetry: () => void;
}

const HEALTH_BADGE_STYLES: Record<ProjectHealthStatus, string> = {
  'On Track': 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  'At Risk': 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Behind: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export function AISummaryBanner({
  open,
  loading,
  error,
  summary,
  onClose,
  onRetry,
}: AISummaryBannerProps) {
  if (!open) return null;

  return (
    <div className="mb-5 rounded-xl border border-zinc-200 bg-white p-4 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
            AI Project Brief
          </h2>
          {summary && !loading && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${HEALTH_BADGE_STYLES[summary.healthStatus]}`}
            >
              {summary.healthStatus}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {loading && (
        <div className="animate-pulse space-y-2.5">
          <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
            <div className="h-16 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
            <div className="h-16 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="shrink-0 rounded-md bg-rose-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-800 dark:bg-rose-600"
          >
            Retry
          </button>
        </div>
      )}

      {summary && !loading && !error && (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            {summary.executiveSummary}
          </p>

          <div className="grid grid-cols-1 gap-4 border-t border-zinc-100 pt-3 md:grid-cols-2 dark:border-zinc-800">
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                Blockers & Overdue
              </h3>
              {summary.blockersAndOverdue.length === 0 ? (
                <p className="text-xs text-zinc-500">No active blockers or overdue items.</p>
              ) : (
                <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {summary.blockersAndOverdue.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Recommended Next Steps
              </h3>
              <ol className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                {summary.recommendedNextSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-semibold text-zinc-500">{idx + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
