import { Router } from 'express';
import { UserRole } from '@deutschwelt/shared';
import { getLessonById, markLessonComplete, startLesson } from './lessonController.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

const router = Router();

router.get('/:lessonId', getLessonById);
router.post('/:lessonId/start', requireAuth, requireRole(UserRole.STUDENT), startLesson);
router.post('/:lessonId/complete', requireAuth, markLessonComplete);

export default router;
