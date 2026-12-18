import type { NextFunction, Request, Response } from 'express';
import type {
  AddMemberInput,
  CreateOrgInput,
  OrganizationDTO,
  TeamMemberDTO,
  UpdateMemberRoleInput,
} from '../../../shared/types.js';
import { prisma } from '../prisma/client.js';

export async function createOrg(
  req: Request<unknown, unknown, CreateOrgInput>,
  res: Response<OrganizationDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const name = req.body.name.trim();

    const org = await prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name,
          ownerId: userId,
          members: {
            create: {
              userId,
              role: 'ADMIN',
            },
          },
        },
      });
      return created;
    });

    res.status(201).json({
      id: org.id,
      name: org.name,
      ownerId: org.ownerId,
      role: 'ADMIN',
    });
  } catch (err) {
    next(err);
  }
}

export async function listOrgs(
  req: Request,
  res: Response<OrganizationDTO[] | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    const memberships = await prisma.teamMember.findMany({
      where: { userId },
      include: {
        organization: {
          include: {
            members: {
              include: {
                user: {
                  select: { id: true, email: true, name: true, createdAt: true },
                },
              },
            },
          },
        },
      },
      orderBy: { organization: { name: 'asc' } },
    });

    const orgs: OrganizationDTO[] = memberships.map((m) => ({
      id: m.organization.id,
      name: m.organization.name,
      ownerId: m.organization.ownerId,
      role: m.role,
      members: m.organization.members.map((member) => ({
        userId: member.userId,
        organizationId: member.organizationId,
        role: member.role,
        user: {
          id: member.user.id,
          email: member.user.email,
          name: member.user.name,
          createdAt: member.user.createdAt.toISOString(),
        },
      })),
    }));

    res.status(200).json(orgs);
  } catch (err) {
    next(err);
  }
}

export async function addMember(
  req: Request<{ orgId: string }, unknown, AddMemberInput>,
  res: Response<TeamMemberDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const { orgId } = req.params;
    const email = req.body.email.toLowerCase().trim();
    const role = req.body.role ?? 'MEMBER';

    const targetUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    if (!targetUser) {
      res.status(404).json({ error: 'User with this email not found' });
      return;
    }

    const existing = await prisma.teamMember.findUnique({
      where: {
        userId_organizationId: {
          userId: targetUser.id,
          organizationId: orgId,
        },
      },
    });

    if (existing) {
      res.status(409).json({ error: 'User is already a member of this organization' });
      return;
    }

    const member = await prisma.teamMember.create({
      data: {
        userId: targetUser.id,
        organizationId: orgId,
        role,
      },
    });

    res.status(201).json({
      userId: member.userId,
      organizationId: member.organizationId,
      role: member.role,
      user: {
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.name,
        createdAt: targetUser.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMemberRole(
  req: Request<{ orgId: string; userId: string }, unknown, UpdateMemberRoleInput>,
  res: Response<TeamMemberDTO | { error: string }>,
  next: NextFunction
): Promise<void> {
  try {
    const { orgId, userId } = req.params;
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { ownerId: true },
    });

    if (!org) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    if (org.ownerId === userId && req.body.role !== 'ADMIN') {
      res.status(400).json({ error: 'Organization owner must remain an ADMIN' });
      return;
    }

    const existing = await prisma.teamMember.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Member not found in this organization' });
      return;
    }

    if (existing.role === 'ADMIN' && req.body.role === 'MEMBER') {
      const adminCount = await prisma.teamMember.count({
        where: { organizationId: orgId, role: 'ADMIN' },
      });
      if (adminCount <= 1) {
        res.status(400).json({ error: 'Organization must have at least one ADMIN' });
        return;
      }
    }

    const updated = await prisma.teamMember.update({
      where: { userId_organizationId: { userId, organizationId: orgId } },
      data: { role: req.body.role },
      include: {
        user: { select: { id: true, email: true, name: true, createdAt: true } },
      },
    });

    res.status(200).json({
      userId: updated.userId,
      organizationId: updated.organizationId,
      role: updated.role,
      user: {
        id: updated.user.id,
        email: updated.user.email,
        name: updated.user.name,
        createdAt: updated.user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function removeMember(
  req: Request<{ orgId: string; userId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { orgId, userId } = req.params;
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      select: { ownerId: true },
    });

    if (!org) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    if (org.ownerId === userId) {
      res.status(400).json({ error: 'Cannot remove the organization owner' });
      return;
    }

    const existing = await prisma.teamMember.findUnique({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });

    if (!existing) {
      res.status(404).json({ error: 'Member not found in this organization' });
      return;
    }

    await prisma.teamMember.delete({
      where: { userId_organizationId: { userId, organizationId: orgId } },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
