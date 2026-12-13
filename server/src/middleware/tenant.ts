import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../prisma/client.js';

export async function tenantMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = req.user?.id;
  const orgId = req.params.orgId;

  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  if (typeof orgId !== 'string' || !orgId) {
    res.status(400).json({ error: 'Organization ID is required' });
    return;
  }

  try {
    const membership = await prisma.teamMember.findUnique({
      where: {
        userId_organizationId: {
          userId,
          organizationId: orgId,
        },
      },
    });

    if (!membership) {
      res.status(403).json({ error: 'Access denied: not a member of this organization' });
      return;
    }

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

export function requireOrgAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.membership?.role !== 'ADMIN') {
    res.status(403).json({ error: 'Admin privileges required for this action' });
    return;
  }
  next();
}
