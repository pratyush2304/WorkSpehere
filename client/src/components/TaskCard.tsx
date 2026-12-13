import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, GripVertical, User } from 'lucide-react';
import type { TaskDTO, TaskPriority } from '@shared/types';

interface TaskCardProps {
  task: TaskDTO;
  onClick: (task: TaskDTO) => void;
  isOverlay?: boolean;
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  LOW: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  MEDIUM: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  HIGH: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export function TaskCard({ task, onClick, isOverlay = false }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', task },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isOverdue =
    task.deadline !== null &&
    task.status !== 'DONE' &&
    new Date(task.deadline).getTime() < Date.now();

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onClick(task)}
      className={`group cursor-pointer rounded-lg border border-zinc-200 bg-white p-3 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'shadow-xl ring-1 ring-zinc-900/10 dark:ring-zinc-100/15' : 'shadow-2xs'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${PRIORITY_STYLES[task.priority]}`}
        >
          {task.priority}
        </span>

        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="cursor-grab rounded p-0.5 text-zinc-400 opacity-0 transition group-hover:opacity-100 hover:bg-zinc-100 hover:text-zinc-700 active:cursor-grabbing dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          aria-label="Drag task"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      <h4 className="mt-2 text-sm font-medium leading-snug text-zinc-900 dark:text-zinc-100">
        {task.title}
      </h4>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400">
          {task.description}
        </p>
      )}

      {(task.deadline || task.assignee) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          {task.deadline ? (
            <span
              className={`inline-flex items-center gap-1 ${
                isOverdue ? 'font-medium text-rose-600 dark:text-rose-400' : ''
              }`}
            >
              <Calendar className="h-3 w-3" />
              {new Date(task.deadline).toLocaleDateString()}
            </span>
          ) : (
            <span />
          )}

          {task.assignee && (
            <span className="inline-flex items-center gap-1 truncate">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{task.assignee.name}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
