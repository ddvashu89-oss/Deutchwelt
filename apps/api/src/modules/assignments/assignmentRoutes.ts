import { Router } from 'express';
import { getAssignments, getAssignmentById, submitAssignment } from './assignmentController.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/auth.js';
import { UserRole } from '@deutschwelt/shared';

const router = Router();

router.use(requireAuth, requireRole(UserRole.STUDENT));
router.get('/', getAssignments);
router.get('/:assignmentId', getAssignmentById);
router.post('/:assignmentId/submissions', submitAssignment);

export default router;
