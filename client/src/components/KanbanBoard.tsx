import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import type { TaskDTO, TaskStatus } from '@shared/types';
import { TaskCard } from './TaskCard';

export const KANBAN_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'TODO', label: 'To Do' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'REVIEW', label: 'Review' },
  { id: 'DONE', label: 'Done' },
];

interface KanbanColumnProps {
  id: TaskStatus;
  label: string;
  tasks: TaskDTO[];
  onAddTask: (status: TaskStatus) => void;
  onSelectTask: (task: TaskDTO) => void;
}

function KanbanColumn({ id, label, tasks, onAddTask, onSelectTask }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[24rem] flex-col rounded-xl border border-zinc-200/80 bg-zinc-100/70 p-3 transition dark:border-zinc-800/80 dark:bg-zinc-900/50 ${
        isOver ? 'ring-2 ring-zinc-900/20 dark:ring-zinc-100/20' : ''
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
            {label}
          </h3>
          <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {tasks.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddTask(id)}
          title={`Add task to ${label}`}
          className="rounded-md p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} onClick={onSelectTask} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

interface KanbanBoardProps {
  tasks: TaskDTO[];
  onOptimisticReorder: (nextTasks: TaskDTO[]) => void;
  onPersistMove: (taskId: string, status: TaskStatus, targetIndex: number) => Promise<void>;
  onAddTask: (status: TaskStatus) => void;
  onSelectTask: (task: TaskDTO) => void;
}

export function KanbanBoard({
  tasks,
  onOptimisticReorder,
  onPersistMove,
  onAddTask,
  onSelectTask,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const tasksByColumn = useMemo(() => {
    const grouped: Record<TaskStatus, TaskDTO[]> = {
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      DONE: [],
    };
    const sorted = [...tasks].sort((a, b) => a.position - b.position);
    for (const task of sorted) {
      grouped[task.status].push(task);
    }
    return grouped;
  }, [tasks]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeId) ?? null,
    [tasks, activeId]
  );

  function findColumnForId(id: string): TaskStatus | null {
    if (KANBAN_COLUMNS.some((c) => c.id === id)) {
      return id as TaskStatus;
    }
    const found = tasks.find((t) => t.id === id);
    return found ? found.status : null;
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeTaskId = String(active.id);
    const overId = String(over.id);
    const activeCol = findColumnForId(activeTaskId);
    const overCol = findColumnForId(overId);

    if (!activeCol || !overCol || activeCol === overCol) return;

    const activeItem = tasks.find((t) => t.id === activeTaskId);
    if (!activeItem) return;

    const overColumnTasks = tasksByColumn[overCol];
    const overIndex = overColumnTasks.findIndex((t) => t.id === overId);
    const insertIndex = overIndex >= 0 ? overIndex : overColumnTasks.length;

    const nextPosition = computeLocalPosition(overColumnTasks, insertIndex);
    const updated = tasks.map((t) =>
      t.id === activeTaskId ? { ...t, status: overCol, position: nextPosition } : t
    );
    onOptimisticReorder(updated);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;

    const activeTaskId = String(active.id);
    const overId = String(over.id);
    const targetCol = findColumnForId(overId);
    const currentTask = tasks.find((t) => t.id === activeTaskId);
    if (!targetCol || !currentTask) return;

    const colTasks = tasksByColumn[targetCol].filter((t) => t.id !== activeTaskId);
    const overIndex = colTasks.findIndex((t) => t.id === overId);
    const targetIndex = overIndex >= 0 ? overIndex : colTasks.length;

    const nextPosition = computeLocalPosition(colTasks, targetIndex);
    const updated = tasks.map((t) =>
      t.id === activeTaskId ? { ...t, status: targetCol, position: nextPosition } : t
    );

    onOptimisticReorder(updated);
    void onPersistMove(activeTaskId, targetCol, targetIndex);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {KANBAN_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            id={col.id}
            label={col.label}
            tasks={tasksByColumn[col.id]}
            onAddTask={onAddTask}
            onSelectTask={onSelectTask}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? <TaskCard task={activeTask} onClick={() => {}} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function computeLocalPosition(siblings: TaskDTO[], index: number): number {
  if (siblings.length === 0) return 1024;
  if (index <= 0) return siblings[0]!.position / 2;
  if (index >= siblings.length) return siblings[siblings.length - 1]!.position + 1024;
  return (siblings[index - 1]!.position + siblings[index]!.position) / 2;
}
