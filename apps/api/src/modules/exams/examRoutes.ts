import { Router } from 'express';
import { UserRole } from '@deutschwelt/shared';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  createTeacherExam,
  getExamAttempt,
  getStudentExams,
  getTeacherExamAttempts,
  getTeacherExams,
  gradeTeacherExamAttempt,
  saveExamAnswers,
  startExam,
  submitExam,
  updateTeacherExamStatus
} from './examController.js';

const router = Router();
router.use(requireAuth);

router.get('/', requireRole(UserRole.STUDENT), getStudentExams);
router.post('/:examId/start', requireRole(UserRole.STUDENT), startExam);
router.get('/attempts/:attemptId', requireRole(UserRole.STUDENT), getExamAttempt);
router.put('/attempts/:attemptId/answers', requireRole(UserRole.STUDENT), saveExamAnswers);
router.post('/attempts/:attemptId/submit', requireRole(UserRole.STUDENT), submitExam);

router.get('/teacher', getTeacherExams);
router.post('/teacher', createTeacherExam);
router.get('/teacher/:examId/attempts', getTeacherExamAttempts);
router.post('/teacher/attempts/:attemptId/grade', gradeTeacherExamAttempt);
router.patch('/teacher/:examId/status', updateTeacherExamStatus);

export default router;
