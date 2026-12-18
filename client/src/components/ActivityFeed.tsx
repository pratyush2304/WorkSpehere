import { Activity, X } from 'lucide-react';
import type { ActivityLogDTO } from '@shared/types';

interface ActivityFeedProps {
  activities: ActivityLogDTO[];
  open: boolean;
  onClose: () => void;
}

export function ActivityFeed({ activities, open, onClose }: ActivityFeedProps) {
  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/30 lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="fixed inset-y-0 right-0 z-40 flex h-screen w-72 shrink-0 flex-col border-l border-zinc-200 bg-white shadow-xl lg:static lg:shadow-none dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-zinc-500" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
              Team Activity
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity feed"
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {activities.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-400">No activity recorded yet</p>
          ) : (
            <ul className="space-y-3">
              {activities.map((entry) => (
                <li
                  key={entry.id}
                  className="border-l-2 border-zinc-200 pl-3 dark:border-zinc-700"
                >
                  <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {entry.user?.name ?? 'Teammate'}
                    </span>{' '}
                    {entry.action}
                  </p>
                  <time className="mt-0.5 block text-[10px] text-zinc-400">
                    {new Date(entry.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
