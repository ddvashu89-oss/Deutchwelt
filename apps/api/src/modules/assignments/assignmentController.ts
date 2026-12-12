import { Request, Response, NextFunction } from 'express';
import { SubmissionStatus } from '@deutschwelt/shared';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { AppError } from '../../middleware/errorHandler.js';

type AssignmentAccess = { batchIds: Set<string>; legacyScopes: Set<string> };

async function getAssignmentAccess(userId: string): Promise<AssignmentAccess> {
  if (isDatabaseConnected) {
    const memberships = await prisma.batchMembership.findMany({
      where: { userId, status: 'ACTIVE', batch: { isActive: true } },
      include: { batch: { include: { teachers: { select: { teacherId: true } } } } }
    });
    return {
      batchIds: new Set(memberships.map((membership: any) => membership.batchId)),
      legacyScopes: new Set(memberships.flatMap((membership: any) =>
        membership.batch.teachers.map((teacher: any) => `${teacher.teacherId}:${membership.batch.level}`)))
    };
  }

  const memberships = store.batchMemberships.filter(membership => membership.userId === userId && (!membership.status || membership.status === 'ACTIVE'));
  const batches = memberships.map(membership => store.batches.find(batch => batch.id === membership.batchId)).filter(batch => batch?.isActive);
  return {
    batchIds: new Set(batches.map(batch => batch!.id)),
    legacyScopes: new Set(batches.flatMap(batch => store.teacherBatchAssignments
      .filter(teacher => teacher.batchId === batch!.id)
      .map(teacher => `${teacher.teacherId}:${batch!.level}`)))
  };
}

function canAccessAssignment(assignment: any, access: AssignmentAccess): boolean {
  if (assignment.status && assignment.status !== 'PUBLISHED') return false;
  return assignment.batchId
    ? access.batchIds.has(assignment.batchId)
    : access.legacyScopes.has(`${assignment.teacherId}:${assignment.level}`);
}

export async function getAssignments(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }

    const access = await getAssignmentAccess(req.user.id);
    if (isDatabaseConnected) {
      const assignments = await prisma.assignment.findMany({
        orderBy: { dueDate: 'asc' },
        include: {
          submissions: {
            where: { userId: req.user.id }
          }
        }
      });

      const formatted = assignments.filter((assignment: any) => canAccessAssignment(assignment, access)).map(a => ({
        ...a,
        submission: a.submissions[0] || null
      }));

      return res.json({ success: true, assignments: formatted });
    } else {
      const formatted = store.assignments.filter(a => canAccessAssignment(a, access)).map(a => {
        const sub = store.submissions.find(s => s.assignmentId === a.id && s.userId === req.user?.id);
        return { ...a, submission: sub || null };
      });

      return res.json({ success: true, assignments: formatted });
    }
  } catch (error) {
    next(error);
  }
}

export async function getAssignmentById(req: Request, res: Response, next: NextFunction) {
  try {
    const { assignmentId } = req.params;
    const access = await getAssignmentAccess(req.user!.id);

    if (isDatabaseConnected) {
      const assignment = await prisma.assignment.findUnique({
        where: { id: assignmentId },
        include: {
          teacher: {
            include: {
              user: {
                select: { firstName: true, lastName: true }
              }
            }
          },
          submissions: req.user ? {
            where: { userId: req.user.id }
          } : undefined
        }
      });

      if (!assignment || !canAccessAssignment(assignment, access)) {
        return next(new AppError('Assignment not found.', 404));
      }

      return res.json({
        success: true,
        assignment: {
          ...assignment,
          submission: (assignment as any).submissions?.[0] || null
        }
      });
    } else {
      const assignment = store.assignments.find(a => a.id === assignmentId);
      if (!assignment || !canAccessAssignment(assignment, access)) {
        return next(new AppError('Assignment not found.', 404));
      }

      const submission = req.user ? store.submissions.find(s => s.assignmentId === assignment.id && s.userId === req.user?.id) : null;
      return res.json({ success: true, assignment: { ...assignment, submission } });
    }
  } catch (error) {
    next(error);
  }
}

export async function submitAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }

    const { assignmentId } = req.params;
    const { content, isDraft = false } = req.body;

    if (typeof content !== 'string' || (!isDraft && !content.trim())) {
      return next(new AppError('Write a response before submitting.', 400));
    }

    const status = isDraft ? SubmissionStatus.DRAFT : SubmissionStatus.SUBMITTED;
    const access = await getAssignmentAccess(req.user.id);

    if (isDatabaseConnected) {
      const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId } });
      if (!assignment || !canAccessAssignment(assignment, access)) return next(new AppError('Assignment not found.', 404));
      if (new Date(assignment.dueDate).getTime() < Date.now()) return next(new AppError('This assignment deadline has passed.', 409));
      const existing = await prisma.assignmentSubmission.findFirst({
        where: { assignmentId, userId: req.user.id }
      });
      if (existing && existing.status !== SubmissionStatus.DRAFT) return next(new AppError('This assignment has already been submitted.', 409));

      let submission;
      if (existing) {
        submission = await prisma.assignmentSubmission.update({
          where: { id: existing.id },
          data: {
            content,
            status,
            submittedAt: new Date()
          }
        });
      } else {
        submission = await prisma.assignmentSubmission.create({
          data: {
            assignmentId,
            userId: req.user.id,
            content,
            status,
            submittedAt: new Date()
          }
        });
      }

      return res.json({
        success: true,
        message: isDraft ? 'Draft saved successfully.' : 'Assignment submitted successfully for teacher grading!',
        submission
      });
    } else {
      const assignment = store.assignments.find(item => item.id === assignmentId);
      if (!assignment || !canAccessAssignment(assignment, access)) return next(new AppError('Assignment not found.', 404));
      if (new Date(assignment.dueDate).getTime() < Date.now()) return next(new AppError('This assignment deadline has passed.', 409));
      let submission = store.submissions.find(s => s.assignmentId === assignmentId && s.userId === req.user?.id);
      if (submission && submission.status !== SubmissionStatus.DRAFT) return next(new AppError('This assignment has already been submitted.', 409));
      if (submission) {
        submission.content = content;
        submission.status = status;
        submission.updatedAt = new Date().toISOString();
      } else {
        submission = {
          id: `sub-${Date.now()}`,
          assignmentId,
          userId: req.user.id,
          content,
          status,
          submittedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        store.submissions.push(submission);
      }

      return res.json({
        success: true,
        message: isDraft ? 'Draft saved successfully.' : 'Assignment submitted successfully for teacher grading!',
        submission
      });
    }
  } catch (error) {
    next(error);
  }
}
