import type { NextFunction, Request, Response } from 'express';
import type {
  CreateProjectInput,
  ProjectDTO,
  UpdateProjectInput,
} from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';

function toProjectDTO(project: {
  id: string;
  title: string;
  description: string | null;
  organizationId: string;
  createdAt: Date;
}): ProjectDTO {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    organizationId: project.organizationId,
    createdAt: project.createdAt.toISOString(),
  };
}

export async function listProjects(
  req: Request<{ orgId: string }>,
  res: Response<ProjectDTO[] | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const projects = await prisma.project.findMany({
      where: { organizationId: req.params.orgId },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json(projects.map(toProjectDTO));
  } catch (err) {
    next(err);
  }
}

export async function createProject(
  req: Request<{ orgId: string }, unknown, CreateProjectInput>,
  res: Response<ProjectDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const project = await prisma.project.create({
      data: {
        title: req.body.title.trim(),
        description: req.body.description?.trim() || null,
        organizationId: req.params.orgId,
      },
    });

    res.status(201).json(toProjectDTO(project));
  } catch (err) {
    next(err);
  }
}

export async function updateProject(
  req: Request<{ orgId: string; projectId: string }, unknown, UpdateProjectInput>,
  res: Response<ProjectDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const { orgId, projectId } = req.params;
    const existing = await prisma.project.findFirst({
      where: { id: projectId, organizationId: orgId },
    });

    if (!existing) {
      res.status(404).json({ error: 'Project not found in this organization' });
      return;
    }

    const updated = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...(req.body.title !== undefined && { title: req.body.title.trim() }),
        ...(req.body.description !== undefined && {
          description: req.body.description === null ? null : req.body.description.trim(),
        }),
      },
    });

    res.status(200).json(toProjectDTO(updated));
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(
  req: Request<{ orgId: string; projectId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orgId, projectId } = req.params;
    const existing = await prisma.project.findFirst({
      where: { id: projectId, organizationId: orgId },
    });

    if (!existing) {
      res.status(404).json({ error: 'Project not found in this organization' });
      return;
    }

    await prisma.project.delete({ where: { id: projectId } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
