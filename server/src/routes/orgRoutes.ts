import { Router } from 'express';
import { z } from 'zod';
import {
  addMember,
  createOrg,
  listOrgs,
  removeMember,
  updateMemberRole,
} from '../controllers/orgController.js';
import { authMiddleware } from '../middleware/auth.js';
import { inviteRateLimiter } from '../middleware/rateLimit.js';
import { requireOrgAdmin, tenantMiddleware } from '../middleware/tenant.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

const createOrgSchema = z.object({
  name: z.string().min(1, 'Organization name is required').max(100),
});

const addMemberSchema = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'MEMBER']).optional(),
});

const updateMemberRoleSchema = z.object({
  role: z.enum(['ADMIN', 'MEMBER']),
});

router.use(authMiddleware);

router.post('/', validateBody(createOrgSchema), createOrg);
router.get('/', listOrgs);
router.post(
  '/:orgId/members',
  inviteRateLimiter,
  tenantMiddleware,
  requireOrgAdmin,
  validateBody(addMemberSchema),
  addMember
);
router.patch(
  '/:orgId/members/:userId',
  tenantMiddleware,
  requireOrgAdmin,
  validateBody(updateMemberRoleSchema),
  updateMemberRole
);
router.delete(
  '/:orgId/members/:userId',
  tenantMiddleware,
  requireOrgAdmin,
  removeMember
);

export default router;
