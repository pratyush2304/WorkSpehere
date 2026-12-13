import { Router } from 'express';
import { getUpcomingNotifications } from '../controllers/notificationController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);
router.get('/upcoming', getUpcomingNotifications);

export default router;
