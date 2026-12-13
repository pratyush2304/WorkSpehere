import { Router } from 'express';
import { z } from 'zod';
import {
  createProject,
  deleteProject,
  listProjects,
  updateProject,
} from '../controllers/projectController.js';
import { authMiddleware } from '../middleware/auth.js';
import { tenantMiddleware } from '../middleware/tenant.js';
import { validateBody } from '../middleware/validate.js';

const router = Router({ mergeParams: true });

const createProjectSchema = z.object({
  title: z.string().min(1, 'Project title is required').max(120),
  description: z.string().max(1000).optional(),
});

const updateProjectSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
});

router.use(authMiddleware, tenantMiddleware);

router.get('/', listProjects);
router.post('/', validateBody(createProjectSchema), createProject);
router.patch('/:projectId', validateBody(updateProjectSchema), updateProject);
router.delete('/:projectId', deleteProject);

export default router;
