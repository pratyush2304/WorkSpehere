import type { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import type {
  ActivityLogDTO,
  CreateTaskInput,
  TaskDTO,
  TaskStatus,
  UpdateTaskInput,
} from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';
import { getIO, projectRoom } from '../socket/index.js';

const POSITION_STEP = 1024;
const MIN_POSITION_GAP = 0.001;

const assigneeSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
} as const;

type TaskWithAssignee = Prisma.TaskGetPayload<{
  include: { assignee: { select: typeof assigneeSelect } };
}>;

type ActivityWithUser = Prisma.ActivityLogGetPayload<{
  include: { user: { select: { id: true; name: true; email: true } } };
}>;

function toTaskDTO(task: TaskWithAssignee): TaskDTO {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    position: task.position,
    deadline: task.deadline ? task.deadline.toISOString() : null,
    projectId: task.projectId,
    assigneeId: task.assigneeId,
    assignee: task.assignee
      ? {
          id: task.assignee.id,
          email: task.assignee.email,
          name: task.assignee.name,
          createdAt: task.assignee.createdAt.toISOString(),
        }
      : null,
  };
}

function toActivityDTO(activity: ActivityWithUser): ActivityLogDTO {
  return {
    id: activity.id,
    action: activity.action,
    projectId: activity.projectId,
    userId: activity.userId,
    createdAt: activity.createdAt.toISOString(),
    user: activity.user,
  };
}

async function verifyOrgAssignee(
  assigneeId: string | null | undefined,
  organizationId: string
): Promise<boolean> {
  if (!assigneeId) return true;
  const member = await prisma.teamMember.findUnique({
    where: {
      userId_organizationId: {
        userId: assigneeId,
        organizationId,
      },
    },
  });
  return Boolean(member);
}

async function computePositionedInsert(
  tx: Prisma.TransactionClient,
  projectId: string,
  status: TaskStatus,
  excludeTaskId: string,
  targetIndex: number
): Promise<number> {
  const siblings = await tx.task.findMany({
    where: { projectId, status, id: { not: excludeTaskId } },
    orderBy: { position: 'asc' },
    select: { id: true, position: true },
  });

  if (siblings.length === 0) {
    return POSITION_STEP;
  }

  const clampedIndex = Math.max(0, Math.min(targetIndex, siblings.length));
  if (clampedIndex === 0) {
    const first = siblings[0]!.position;
    if (first > MIN_POSITION_GAP * 2) {
      return first / 2;
    }
    return rebalanceAndCompute(tx, siblings, 0);
  }

  if (clampedIndex === siblings.length) {
    return siblings[siblings.length - 1]!.position + POSITION_STEP;
  }

  const prev = siblings[clampedIndex - 1]!.position;
  const next = siblings[clampedIndex]!.position;
  if (next - prev > MIN_POSITION_GAP) {
    return (prev + next) / 2;
  }

  return rebalanceAndCompute(tx, siblings, clampedIndex);
}

async function rebalanceAndCompute(
  tx: Prisma.TransactionClient,
  siblings: Array<{ id: string; position: number }>,
  insertIndex: number
): Promise<number> {
  let cursor = POSITION_STEP;
  let resultPosition = POSITION_STEP;

  for (let i = 0; i <= siblings.length; i++) {
    if (i === insertIndex) {
      resultPosition = cursor;
      cursor += POSITION_STEP;
    }
    if (i < siblings.length) {
      await tx.task.update({
        where: { id: siblings[i]!.id },
        data: { position: cursor },
      });
      cursor += POSITION_STEP;
    }
  }

  return resultPosition;
}

export async function listTasks(
  req: Request<{ projectId: string }>,
  res: Response<TaskDTO[] | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const tasks = await prisma.task.findMany({
      where: { projectId: req.params.projectId },
      include: { assignee: { select: assigneeSelect } },
      orderBy: [{ status: 'asc' }, { position: 'asc' }],
    });

    res.status(200).json(tasks.map(toTaskDTO));
  } catch (err) {
    next(err);
  }
}

export async function listActivities(
  req: Request<{ projectId: string }>,
  res: Response<ActivityLogDTO[] | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const activities = await prisma.activityLog.findMany({
      where: { projectId: req.params.projectId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.status(200).json(activities.map(toActivityDTO));
  } catch (err) {
    next(err);
  }
}

export async function createTask(
  req: Request<{ projectId: string }, unknown, CreateTaskInput>,
  res: Response<TaskDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req.params;
    const userId = req.user!.id;
    const organizationId = req.project!.organizationId;
    const status: TaskStatus = req.body.status ?? 'TODO';

    if (!(await verifyOrgAssignee(req.body.assigneeId, organizationId))) {
      res.status(400).json({ error: 'Assignee must be a member of this organization' });
      return;
    }

    const { task, activity } = await prisma.$transaction(async (tx) => {
      const lastTask = await tx.task.findFirst({
        where: { projectId, status },
        orderBy: { position: 'desc' },
        select: { position: true },
      });

      const position = (lastTask?.position ?? 0) + POSITION_STEP;

      const createdTask = await tx.task.create({
        data: {
          title: req.body.title.trim(),
          description: req.body.description?.trim() || null,
          status,
          priority: req.body.priority ?? 'MEDIUM',
          position,
          deadline: req.body.deadline ? new Date(req.body.deadline) : null,
          projectId,
          assigneeId: req.body.assigneeId ?? null,
        },
        include: { assignee: { select: assigneeSelect } },
      });

      const createdActivity = await tx.activityLog.create({
        data: {
          action: `Created task "${createdTask.title}"`,
          projectId,
          userId,
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });

      return { task: createdTask, activity: createdActivity };
    });

    const taskDTO = toTaskDTO(task);
    const activityDTO = toActivityDTO(activity);

    const io = getIO();
    if (io) {
      const room = projectRoom(projectId);
      io.to(room).emit('task:created', taskDTO);
      io.to(room).emit('activity:new', activityDTO);
    }

    res.status(201).json(taskDTO);
  } catch (err) {
    next(err);
  }
}

export async function updateTask(
  req: Request<{ projectId: string; taskId: string }, unknown, UpdateTaskInput>,
  res: Response<TaskDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId, taskId } = req.params;
    const userId = req.user!.id;
    const organizationId = req.project!.organizationId;

    const existing = await prisma.task.findFirst({
      where: { id: taskId, projectId },
    });

    if (!existing) {
      res.status(404).json({ error: 'Task not found in this project' });
      return;
    }

    if (
      req.body.assigneeId !== undefined &&
      !(await verifyOrgAssignee(req.body.assigneeId, organizationId))
    ) {
      res.status(400).json({ error: 'Assignee must be a member of this organization' });
      return;
    }

    const nextStatus: TaskStatus = req.body.status ?? existing.status;
    const nextTitle = req.body.title !== undefined ? req.body.title.trim() : existing.title;

    const { task, activity } = await prisma.$transaction(async (tx) => {
      let nextPosition = existing.position;

      if (req.body.targetIndex !== undefined) {
        nextPosition = await computePositionedInsert(
          tx,
          projectId,
          nextStatus,
          taskId,
          req.body.targetIndex
        );
      } else if (req.body.position !== undefined) {
        nextPosition = req.body.position;
      } else if (nextStatus !== existing.status) {
        const lastTask = await tx.task.findFirst({
          where: { projectId, status: nextStatus, id: { not: taskId } },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        nextPosition = (lastTask?.position ?? 0) + POSITION_STEP;
      }

      const updatedTask = await tx.task.update({
        where: { id: taskId },
        data: {
          ...(req.body.title !== undefined && { title: nextTitle }),
          ...(req.body.description !== undefined && {
            description:
              req.body.description === null ? null : req.body.description.trim() || null,
          }),
          status: nextStatus,
          ...(req.body.priority !== undefined && { priority: req.body.priority }),
          position: nextPosition,
          ...(req.body.deadline !== undefined && {
            deadline: req.body.deadline ? new Date(req.body.deadline) : null,
          }),
          ...(req.body.assigneeId !== undefined && { assigneeId: req.body.assigneeId }),
        },
        include: { assignee: { select: assigneeSelect } },
      });

      const actionText =
        nextStatus !== existing.status
          ? `Moved "${updatedTask.title}" to ${nextStatus}`
          : `Updated task "${updatedTask.title}"`;

      const createdActivity = await tx.activityLog.create({
        data: {
          action: actionText,
          projectId,
          userId,
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });

      return { task: updatedTask, activity: createdActivity };
    });

    const taskDTO = toTaskDTO(task);
    const activityDTO = toActivityDTO(activity);

    const io = getIO();
    if (io) {
      const room = projectRoom(projectId);
      io.to(room).emit('task:updated', taskDTO);
      io.to(room).emit('activity:new', activityDTO);
    }

    res.status(200).json(taskDTO);
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(
  req: Request<{ projectId: string; taskId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId, taskId } = req.params;
    const userId = req.user!.id;

    const existing = await prisma.task.findFirst({
      where: { id: taskId, projectId },
    });

    if (!existing) {
      res.status(404).json({ error: 'Task not found in this project' });
      return;
    }

    const activity = await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: taskId } });
      return tx.activityLog.create({
        data: {
          action: `Deleted task "${existing.title}"`,
          projectId,
          userId,
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
    });

    const io = getIO();
    if (io) {
      const room = projectRoom(projectId);
      io.to(room).emit('task:deleted', { taskId, projectId });
      io.to(room).emit('activity:new', toActivityDTO(activity));
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
