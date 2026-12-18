import { Router } from 'express';
import { z } from 'zod';
import { generateProjectSummary } from '../controllers/aiController.js';
import {
  createTask,
  deleteTask,
  listActivities,
  listTasks,
  updateTask,
} from '../controllers/taskController.js';
import { authMiddleware } from '../middleware/auth.js';
import { projectAccessMiddleware } from '../middleware/projectAccess.js';
import { aiRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';

const router = Router({ mergeParams: true });

const taskStatusEnum = z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']);
const taskPriorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);

const createTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200),
  description: z.string().max(2000).optional(),
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  deadline: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().min(1).nullable().optional(),
});

const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  position: z.number().finite().optional(),
  targetIndex: z.number().int().min(0).optional(),
  deadline: z.string().datetime({ offset: true }).nullable().optional(),
  assigneeId: z.string().min(1).nullable().optional(),
});

router.use(authMiddleware, projectAccessMiddleware);

router.get('/tasks', listTasks);
router.post('/tasks', validateBody(createTaskSchema), createTask);
router.patch('/tasks/:taskId', validateBody(updateTaskSchema), updateTask);
router.delete('/tasks/:taskId', deleteTask);
router.get('/activities', listActivities);
router.post('/ai-summary', aiRateLimiter, generateProjectSummary);

export default router;
