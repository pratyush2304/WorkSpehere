import type { NextFunction, Request, Response } from 'express';
import type { UpcomingNotificationDTO } from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';

export async function getUpcomingNotifications(
  req: Request,
  res: Response<UpcomingNotificationDTO[] | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const now = new Date();
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const tasks = await prisma.task.findMany({
      where: {
        assigneeId: userId,
        status: { not: 'DONE' },
        deadline: {
          not: null,
          lte: in24Hours,
        },
      },
      include: {
        project: {
          select: {
            id: true,
            title: true,
            organizationId: true,
          },
        },
      },
      orderBy: { deadline: 'asc' },
    });

    const notifications: UpcomingNotificationDTO[] = tasks.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status,
      priority: task.priority,
      deadline: task.deadline!.toISOString(),
      projectId: task.project.id,
      projectTitle: task.project.title,
      organizationId: task.project.organizationId,
      isOverdue: task.deadline!.getTime() < now.getTime(),
    }));

    res.status(200).json(notifications);
  } catch (err) {
    next(err);
  }
}
