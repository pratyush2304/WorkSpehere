import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../prisma/client.js';

export async function projectAccessMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = req.user?.id;
  const projectId = req.params.projectId;

  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (typeof projectId !== 'string' || !projectId) {
    res.status(400).json({ error: 'Project ID is required' });
    return;
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, organizationId: true, title: true },
    });

    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }

    const membership = await prisma.teamMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId: project.organizationId,
        },
      },
    });

    if (!membership) {
      res.status(403).json({ error: 'Access denied: not a member of this project organization' });
      return;
    }

    req.project = project;
    req.membership = {
      userId: membership.userId,
      organizationId: membership.organizationId,
      role: membership.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}
