import { Request, Response, NextFunction } from 'express';
import path from 'path';
import { SubmissionStatus, UserRole } from '@deutschwelt/shared';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { AppError } from '../../middleware/errorHandler.js';
import { driveFileUrl, isGoogleDriveConfigured, trashDriveFile } from '../../services/googleDrive.js';
import { discardTemporaryUpload, persistUploadedFile, removeStoredFile } from '../../services/uploadStorage.js';
import {
  getTeacherAssignedBatchIds,
  getTeacherVisibleSpeakingAttempts,
  isUserAuthorizedForSpeakingAttempt,
  resolveTeacherProfileIdForUser
} from '../../services/speakingAccess.js';

/**
 * Resolves the active teacher's TeacherProfile ID
 */
function resolveTeacherProfileId(req: Request): string {
  return resolveTeacherProfileIdForUser(req.user);
}

/**
 * Resolves the batch IDs assigned strictly to this teacher
 */
async function getAssignedBatchIds(teacherProfileId: string, userId: string): Promise<string[]> {
  return getTeacherAssignedBatchIds(teacherProfileId, userId);
}

function formatDriveAssetSize(sizeBytes: bigint | number) {
  return `${(Number(sizeBytes) / (1024 * 1024)).toFixed(1)} MB`;
}

function driveAssetToLecture(asset: any) {
  return {
    id: asset.id,
    teacherId: asset.teacherProfileId,
    batchId: asset.batchId,
    title: asset.title,
    description: asset.description || '',
    level: asset.level,
    videoUrl: asset.externalUrl || (asset.driveFileId ? driveFileUrl(asset.driveFileId) : ''),
    durationMinutes: asset.durationMinutes || 45,
    scheduledFor: asset.scheduledFor || asset.createdAt,
    isLive: asset.isLive,
    meetingUrl: asset.meetingUrl || '',
    fileSize: formatDriveAssetSize(asset.sizeBytes),
    originalFilename: asset.fileName,
    status: 'PUBLISHED',
    createdAt: asset.createdAt,
    batch: asset.batch
  };
}

function driveAssetToMaterial(asset: any) {
  // Legacy local uploads were never deployed with the Vercel application.
  // Preserve their source URL in the database, but do not offer a broken download.
  const legacyLocalUpload = asset.externalUrl?.startsWith('/uploads/');
  return {
    id: asset.id,
    teacherId: asset.teacherProfileId,
    batchId: asset.batchId,
    title: asset.title,
    category: asset.category || 'WORKSHEET',
    description: asset.description || '',
    fileUrl: legacyLocalUpload ? '' : asset.externalUrl || (asset.driveFileId ? driveFileUrl(asset.driveFileId) : ''),
    fileUnavailable: Boolean(legacyLocalUpload),
    fileType: path.extname(asset.fileName).replace('.', '').toUpperCase() || 'FILE',
    fileSize: formatDriveAssetSize(asset.sizeBytes),
    level: asset.level,
    createdAt: asset.createdAt,
    batch: asset.batch
  };
}

/**
 * 1. TEACHER DASHBOARD
 * Strictly isolated: Only aggregates statistics for this teacher's assigned batches and students.
 */
export async function getTeacherDashboard(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }

    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user.id);

    if (isDatabaseConnected) {
      const batches = await prisma.teacherBatch.findMany({
        where: { id: { in: assignedBatchIds } },
        include: {
          memberships: { where: { status: 'ACTIVE' }, include: { user: true } }
        }
      });

      const studentUserIds = Array.from(
        new Set(batches.flatMap(b => b.memberships.map(m => m.userId)))
      );

      const [pendingSubmissions, visibleSpeaking, evaluatedSubmissions] = await Promise.all([
        prisma.assignmentSubmission.findMany({
          where: {
            ...(req.user.role === UserRole.ADMIN ? {} : { userId: { in: studentUserIds } }),
            status: SubmissionStatus.SUBMITTED
          },
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true } },
            assignment: { select: { id: true, title: true, maxPoints: true } }
          }
        }),
        getTeacherVisibleSpeakingAttempts(req.user),
        prisma.assignmentSubmission.findMany({
          where: {
            ...(req.user.role === UserRole.ADMIN ? {} : { userId: { in: studentUserIds } }),
            status: SubmissionStatus.GRADED
          },
          select: { score: true }
        })
      ]);
      const pendingSpeaking = visibleSpeaking.filter((s: any) => s.status === SubmissionStatus.SUBMITTED);

      const upcomingClasses = await prisma.liveClass.findMany({
        where: { teacherProfileId, startsAt: { gte: new Date() } },
        orderBy: { startsAt: 'asc' }, take: 5,
        include: { batch: { select: { name: true } } }
      });

      const avgScore = evaluatedSubmissions.length > 0
        ? Math.round(evaluatedSubmissions.reduce((acc, s) => acc + (s.score || 0), 0) / evaluatedSubmissions.length)
        : 0;

      return res.json({
        success: true,
        stats: {
          totalBatches: batches.length,
          totalStudents: studentUserIds.length,
          pendingSubmissionsCount: pendingSubmissions.length + pendingSpeaking.length,
          reviewedThisWeek: evaluatedSubmissions.length,
          averageScorePercentage: avgScore,
          upcomingClasses,
          recentSubmissions: [
            ...pendingSubmissions.map(s => ({
              id: s.id,
              studentName: `${s.user.firstName} ${s.user.lastName}`,
              assignmentTitle: s.assignment.title,
              submittedAt: s.submittedAt.toISOString(),
              type: 'WRITING'
            })),
            ...pendingSpeaking.map(s => ({
              id: s.id,
              studentName: `${s.user.firstName} ${s.user.lastName}`,
              assignmentTitle: s.prompt.title,
              submittedAt: s.submittedAt.toISOString(),
              type: 'SPEAKING'
            }))
          ]
        }
      });
    } else {
      const myBatches = store.batches.filter(b => assignedBatchIds.includes(b.id));
      const myMemberships = store.batchMemberships.filter(bm => assignedBatchIds.includes(bm.batchId) && (!bm.status || bm.status === 'ACTIVE'));
      const studentUserIds = Array.from(new Set(myMemberships.map(bm => bm.userId)));

      const pendingWriting = store.submissions.filter(
        s => (req.user?.role === UserRole.ADMIN || studentUserIds.includes(s.userId)) && s.status === SubmissionStatus.SUBMITTED
      );
      const visibleSpeaking = await getTeacherVisibleSpeakingAttempts(req.user);
      const pendingSpeaking = visibleSpeaking.filter((sa: any) => sa.status === SubmissionStatus.SUBMITTED);

      return res.json({
        success: true,
        stats: {
          totalBatches: myBatches.length,
          totalStudents: studentUserIds.length,
          pendingSubmissionsCount: pendingWriting.length + pendingSpeaking.length,
          reviewedThisWeek: store.submissions.filter(s => studentUserIds.includes(s.userId) && s.status === SubmissionStatus.GRADED).length,
          averageScorePercentage: 0,
          upcomingClasses: [],
          recentSubmissions: [
            ...pendingWriting.map(s => {
              const u = store.users.find(usr => usr.id === s.userId);
              const a = store.assignments.find(asg => asg.id === s.assignmentId);
              return {
                id: s.id,
                studentName: u ? `${u.firstName} ${u.lastName}` : 'Student',
                assignmentTitle: a ? a.title : 'Assignment',
                submittedAt: s.submittedAt,
                type: 'WRITING'
              };
            }),
            ...pendingSpeaking.map((s: any) => ({
              id: s.id,
              studentName: s.user ? `${s.user.firstName} ${s.user.lastName}` : 'Student',
              assignmentTitle: s.prompt ? s.prompt.title : 'Speaking Prompt',
              submittedAt: s.submittedAt,
              type: 'SPEAKING'
            }))
          ]
        }
      });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 2. TEACHER BATCHES
 * Strictly isolated: Returns ONLY batches assigned to this teacher.
 */
export async function getTeacherBatches(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);

    if (isDatabaseConnected) {
      const batches = await prisma.teacherBatch.findMany({
        where: { id: { in: assignedBatchIds } },
        include: {
          memberships: {
            where: { status: 'ACTIVE' },
            include: {
              user: {
                select: { id: true, firstName: true, lastName: true, email: true, phone: true, studentProfile: true }
              }
            }
          }
        }
      });
      return res.json({ success: true, batches });
    } else {
      const batches = store.batches
        .filter(b => assignedBatchIds.includes(b.id))
        .map(b => ({
          ...b,
          memberships: store.batchMemberships
            .filter(bm => bm.batchId === b.id && (!bm.status || bm.status === 'ACTIVE'))
            .map(bm => ({
              ...bm,
              user: store.users.find(u => u.id === bm.userId)
            }))
        }));
      return res.json({ success: true, batches });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 3. TEACHER STUDENTS
 * Strictly isolated: Returns ONLY students enrolled in this teacher's batches.
 */
export async function getTeacherStudents(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);

    if (isDatabaseConnected) {
      const memberships = await prisma.batchMembership.findMany({
        where: { batchId: { in: assignedBatchIds }, status: 'ACTIVE' },
        include: {
          batch: true,
          user: {
            include: {
              studentProfile: true,
              lessonProgresses: { where: { isCompleted: true } }
            }
          }
        }
      });

      const students = memberships.map((m: any) => ({
        id: m.user?.id || m.userId,
        firstName: m.user?.firstName || 'Student',
        lastName: m.user?.lastName || '',
        email: m.user?.email || '',
        phone: m.user?.phone || '',
        batchId: m.batch?.id || m.batchId,
        batchName: m.batch?.name || 'Assigned Batch',
        batchLevel: m.batch?.level || 'A1',
        status: m.status,
        joinedAt: m.joinedAt,
        currentLevel: m.user?.studentProfile?.currentLevel || 'A1',
        streakCount: m.user?.studentProfile?.streakCount || 0,
        completedLessonsCount: m.user?.lessonProgresses?.length || 0
      }));

      return res.json({ success: true, students });
    } else {
      const myMemberships = store.batchMemberships.filter(bm => assignedBatchIds.includes(bm.batchId) && (!bm.status || bm.status === 'ACTIVE'));
      const students = myMemberships.map(bm => {
        const user = store.users.find(u => u.id === bm.userId);
        const batch = store.batches.find(b => b.id === bm.batchId);
        const profile = store.studentProfiles.find(sp => sp.userId === bm.userId);
        const progress = store.lessonProgress.filter(lp => lp.userId === bm.userId && lp.isCompleted);

        return {
          id: user?.id || bm.userId,
          firstName: user?.firstName || 'Student',
          lastName: user?.lastName || '',
          email: user?.email || '',
          phone: user?.phone || '',
          batchId: batch?.id || bm.batchId,
          batchName: batch?.name || 'Assigned Batch',
          batchLevel: batch?.level || 'A1',
          status: bm.status,
          joinedAt: bm.joinedAt,
          currentLevel: profile?.currentLevel || 'A1',
          streakCount: profile?.streakCount || 7,
          completedLessonsCount: progress.length
        };
      });

      return res.json({ success: true, students });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 4. TEACHER SUBMISSIONS (WRITING & SPEAKING)
 * Strictly isolated: Only returns submissions from students enrolled in this teacher's batches.
 */
export async function getTeacherSubmissions(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    const isAdmin = req.user?.role === UserRole.ADMIN;

    if (isDatabaseConnected) {
      let studentUserIds: string[] = [];
      if (!isAdmin) {
        const myMemberships = await prisma.batchMembership.findMany({
          where: { batchId: { in: assignedBatchIds }, status: 'ACTIVE' },
          select: { userId: true }
        });
        studentUserIds = myMemberships.map((m: any) => m.userId);
      }

      const [writing, speaking] = await Promise.all([
        prisma.assignmentSubmission.findMany({
          where: isAdmin ? {} : { userId: { in: studentUserIds } },
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true } },
            assignment: true
          },
          orderBy: { submittedAt: 'desc' }
        }),
        getTeacherVisibleSpeakingAttempts(req.user!)
      ]);

      return res.json({ success: true, writing, speaking });
    } else {
      const myMemberships = store.batchMemberships.filter(bm => assignedBatchIds.includes(bm.batchId) && (!bm.status || bm.status === 'ACTIVE'));
      const studentUserIds = myMemberships.map(bm => bm.userId);

      const writing = store.submissions
        .filter(s => isAdmin || studentUserIds.includes(s.userId))
        .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime())
        .map(s => ({
          ...s,
          user: store.users.find(u => u.id === s.userId),
          assignment: store.assignments.find(a => a.id === s.assignmentId)
        }));

      const speaking = await getTeacherVisibleSpeakingAttempts(req.user!);

      return res.json({ success: true, writing, speaking });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 5. CREATE ASSIGNMENT
 */
export async function createAssignment(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, description, level, dueDate, maxPoints = 100, instructions, rubricCriteria, batchId } = req.body;
    const teacherProfileId = resolveTeacherProfileId(req);
    if (!batchId || typeof batchId !== 'string') return next(new AppError('Choose a target batch for this assignment.', 400));
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    if (req.user?.role !== UserRole.ADMIN && !assignedBatchIds.includes(batchId)) {
      return next(new AppError('You can only create assignments for your assigned batches.', 403));
    }
    const batch = isDatabaseConnected
      ? await prisma.teacherBatch.findUnique({ where: { id: batchId } })
      : store.batches.find(item => item.id === batchId);
    if (!batch?.isActive) return next(new AppError('Choose an active batch.', 400));
    if (batch.level !== level) return next(new AppError('Assignment level must match the target batch.', 400));
    const deadline = new Date(dueDate);
    if (!Number.isFinite(deadline.getTime()) || deadline.getTime() <= Date.now()) return next(new AppError('Choose a future assignment deadline.', 400));
    if (!title?.trim() || !description?.trim() || !instructions?.trim() || !Number.isFinite(Number(maxPoints)) || Number(maxPoints) <= 0) return next(new AppError('Complete the assignment details and enter valid points.', 400));

    if (isDatabaseConnected) {
      const assignment = await prisma.assignment.create({
        data: {
          teacherId: teacherProfileId,
          batchId,
          title,
          description,
          level,
          dueDate: new Date(dueDate),
          maxPoints,
          instructions,
          rubricCriteria: rubricCriteria || []
        }
      });
      return res.status(201).json({ success: true, assignment });
    } else {
      const assignment = {
        id: `assign-${Date.now()}`,
        teacherId: teacherProfileId,
        batchId,
        title,
        description,
        level,
        dueDate,
        maxPoints,
        instructions,
        rubricCriteria: rubricCriteria || [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      store.assignments.push(assignment);
      return res.status(201).json({ success: true, assignment });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 6. GRADE WRITING SUBMISSION
 */
export async function gradeWritingSubmission(req: Request, res: Response, next: NextFunction) {
  try {
    const { submissionId } = req.params;
    const { score, teacherFeedback, rubricScores } = req.body;
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    if (typeof score !== 'number' || !Number.isFinite(score)) return next(new AppError('Enter a valid score.', 400));

    if (isDatabaseConnected) {
      const current = await prisma.assignmentSubmission.findUnique({ where: { id: submissionId }, include: { assignment: true } });
      if (!current) return next(new AppError('Submission not found.', 404));
      const membership = await prisma.batchMembership.findFirst({ where: {
        userId: current.userId,
        status: 'ACTIVE',
        batchId: current.assignment.batchId || { in: assignedBatchIds },
        batch: { isActive: true, ...(current.assignment.batchId ? {} : { level: current.assignment.level }) }
      } });
      if (!membership || current.assignment.teacherId !== teacherProfileId || (current.assignment.batchId && !assignedBatchIds.includes(current.assignment.batchId))) {
        return next(new AppError('This submission is outside your assigned batches.', 403));
      }
      if (score < 0 || score > current.assignment.maxPoints) return next(new AppError('Score is outside the allowed range.', 400));
      const submission = await prisma.assignmentSubmission.update({
        where: { id: submissionId },
        data: {
          score,
          teacherFeedback,
          rubricScores,
          status: SubmissionStatus.GRADED,
          evaluatedAt: new Date()
        }
      });

      await prisma.notification.create({
        data: {
          userId: submission.userId,
          title: 'Aufgabe korrigiert / Assignment graded',
          message: `Your teacher evaluated your submission with a score of ${score} points.`,
          type: 'FEEDBACK',
          linkUrl: '/student/assignments'
        }
      });

      return res.json({ success: true, message: 'Submission evaluated successfully.', submission });
    } else {
      const sub = store.submissions.find(s => s.id === submissionId);
      if (!sub) return next(new AppError('Submission not found.', 404));
      const assignment = store.assignments.find(item => item.id === sub.assignmentId);
      const studentInBatch = store.batchMemberships.some(item => {
        const batch = store.batches.find(candidate => candidate.id === item.batchId);
        return item.userId === sub.userId && assignedBatchIds.includes(item.batchId)
          && (!item.status || item.status === 'ACTIVE') && batch?.isActive
          && (assignment?.batchId ? item.batchId === assignment.batchId : batch.level === assignment?.level);
      });
      if (!assignment || !studentInBatch || assignment.teacherId !== teacherProfileId || (assignment.batchId && !assignedBatchIds.includes(assignment.batchId))) {
        return next(new AppError('This submission is outside your assigned batches.', 403));
      }
      if (score < 0 || score > assignment.maxPoints) return next(new AppError('Score is outside the allowed range.', 400));

      sub.score = score;
      sub.teacherFeedback = teacherFeedback;
      sub.rubricScores = rubricScores;
      sub.status = SubmissionStatus.GRADED;
      sub.evaluatedAt = new Date().toISOString();

      store.notifications.push({
        id: `notif-${Date.now()}`,
        userId: sub.userId,
        title: 'Aufgabe korrigiert / Assignment graded',
        message: `Your teacher evaluated your submission with a score of ${score} points.`,
        type: 'FEEDBACK',
        linkUrl: '/student/assignments',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      return res.json({ success: true, message: 'Submission evaluated successfully.', submission: sub });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 7. GRADE SPEAKING ATTEMPT
 */
export async function gradeSpeakingAttempt(req: Request, res: Response, next: NextFunction) {
  try {
    const { attemptId } = req.params;
    const { score, teacherFeedback, rubricScores } = req.body;
    const teacherProfileId = resolveTeacherProfileId(req);
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) return next(new AppError('Enter a score from 0 to 100.', 400));

    if (isDatabaseConnected) {
      const current = await prisma.speakingAttempt.findUnique({ where: { id: attemptId }, include: { prompt: { select: { level: true } } } });
      if (!current) return next(new AppError('Speaking attempt not found.', 404));
      const allowed = await isUserAuthorizedForSpeakingAttempt(req.user!, current);
      if (!allowed) return next(new AppError('This attempt is outside your assigned batches.', 403));
      const evaluatorTeacherId = req.user?.teacherProfile?.id || null;
      const attempt = await prisma.speakingAttempt.update({
        where: { id: attemptId },
        data: {
          score,
          teacherFeedback,
          rubricScores,
          status: SubmissionStatus.GRADED,
          evaluatedAt: new Date(),
          teacherId: evaluatorTeacherId
        }
      });

      await prisma.notification.create({
        data: {
          userId: attempt.userId,
          title: 'Sprechübung bewertet / Speaking evaluated',
          message: `Your teacher has provided feedback on your speaking submission (Score: ${score}/100).`,
          type: 'FEEDBACK',
          linkUrl: '/student/speaking'
        }
      });

      return res.json({ success: true, message: 'Speaking attempt evaluated successfully.', attempt });
    } else {
      const att = store.speakingAttempts.find(a => a.id === attemptId);
      if (!att) return next(new AppError('Speaking attempt not found.', 404));
      const allowed = await isUserAuthorizedForSpeakingAttempt(req.user!, att);
      if (!allowed) return next(new AppError('This attempt is outside your assigned batches.', 403));

      att.score = score;
      att.teacherFeedback = teacherFeedback;
      att.rubricScores = rubricScores;
      att.status = SubmissionStatus.GRADED;
      att.evaluatedAt = new Date().toISOString();
      att.teacherId = teacherProfileId;

      store.notifications.push({
        id: `notif-${Date.now()}`,
        userId: att.userId,
        title: 'Sprechübung bewertet / Speaking evaluated',
        message: `Your teacher has provided feedback on your speaking submission (Score: ${score}/100).`,
        type: 'FEEDBACK',
        linkUrl: '/student/speaking',
        isRead: false,
        createdAt: new Date().toISOString()
      });

      return res.json({ success: true, message: 'Speaking attempt evaluated successfully.', attempt: att });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * 8. TEACHER LECTURES & LIVE SESSIONS
 * Teacher can upload recorded lectures or schedule live classes for their batches.
 */
export async function getTeacherLectures(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);

    if (isDatabaseConnected) {
      const [stored, local] = await Promise.all([
        prisma.driveAsset.findMany({
          where: {
            type: 'TEACHER_LECTURE',
            OR: [{ batchId: { in: assignedBatchIds } }, { teacherProfileId }]
          },
          include: { batch: true },
          orderBy: { createdAt: 'desc' }
        }),
        Promise.resolve(store.teacherLectures.filter(l =>
          (assignedBatchIds.includes(l.batchId) || l.teacherId === teacherProfileId) && !l.videoUrl?.startsWith('/api/v1/files/')
        ).map(l => ({ ...l, batch: store.batches.find(b => b.id === l.batchId) })))
      ]);
      return res.json({ success: true, lectures: [...stored.map(driveAssetToLecture), ...local] });
    }

    const lectures = store.teacherLectures
      .filter(l => assignedBatchIds.includes(l.batchId) || l.teacherId === teacherProfileId)
      .map(l => ({
        ...l,
        batch: store.batches.find(b => b.id === l.batchId)
      }));

    return res.json({ success: true, lectures });
  } catch (error) {
    next(error);
  }
}

export async function uploadLectureVideo(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      return next(new AppError('No video file provided for upload.', 400));
    }
    if (isGoogleDriveConfigured()) {
      await discardTemporaryUpload(req.file);
      return next(new AppError('Upload videos through the batch lecture form so each Drive file is linked to its lecture and access rules.', 400));
    }
    const upload = await persistUploadedFile(req.file);
    const sizeMb = (upload.sizeBytes / (1024 * 1024)).toFixed(1) + ' MB';
    return res.json({
      success: true,
      message: 'Video file uploaded successfully.',
      fileUrl: upload.fileUrl,
      fileName: upload.fileName,
      fileSize: sizeMb,
      mimeType: upload.mimeType
    });
  } catch (error) {
    next(error);
  }
}

export async function createTeacherLecture(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, description, level, durationMinutes = 45, scheduledFor, meetingUrl, batchId } = req.body;
    let videoUrl = req.body.videoUrl || '';
    let fileSize = req.body.fileSize;
    let originalFilename = req.body.originalFilename;
    const teacherProfileId = resolveTeacherProfileId(req);

    if (!title || !batchId) {
      await discardTemporaryUpload(req.file);
      return next(new AppError('Lecture title and target batch are required.', 400));
    }

    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    if (req.user?.role !== UserRole.ADMIN && !assignedBatchIds.includes(batchId)) {
      await discardTemporaryUpload(req.file);
      return next(new AppError('You can only publish lectures to your assigned batches.', 403));
    }

    let storedUpload: Awaited<ReturnType<typeof persistUploadedFile>> | null = null;

    if (req.file) {
      storedUpload = await persistUploadedFile(req.file);
      videoUrl = storedUpload.fileUrl;
      fileSize = (storedUpload.sizeBytes / (1024 * 1024)).toFixed(1) + ' MB';
      originalFilename = storedUpload.fileName;
    }

    const isLive = req.body.isLive === 'true' || req.body.isLive === true;
    if (!req.file && !isLive && (typeof videoUrl !== 'string' || !/^https?:\/\/[^\s]+$/i.test(videoUrl))) {
      return next(new AppError('Upload a video or provide a valid public video URL.', 400));
    }

    if (isDatabaseConnected) {
      let asset;
      try {
        asset = await prisma.driveAsset.create({
          data: {
            driveFileId: storedUpload?.driveFileId || null,
            externalUrl: storedUpload?.driveFileId ? null : videoUrl || null,
            type: 'TEACHER_LECTURE',
            ownerId: req.user!.id,
            teacherProfileId,
            batchId,
            title,
            description: description || '',
            fileName: storedUpload?.fileName || title,
            mimeType: storedUpload?.mimeType || 'text/uri-list',
            sizeBytes: BigInt(storedUpload?.sizeBytes || 0),
            level: level || 'A1',
            durationMinutes: Number(durationMinutes) || 45,
            scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
            isLive,
            meetingUrl: meetingUrl || null
          },
          include: { batch: true }
        });
      } catch (error) {
        if (storedUpload?.driveFileId) await trashDriveFile(storedUpload.driveFileId).catch(() => undefined);
        throw error;
      }
      return res.status(201).json({
        success: true,
        message: storedUpload ? 'Lecture uploaded and saved to Google Drive.' : 'Lecture published successfully.',
        lecture: driveAssetToLecture(asset)
      });
    }

    const newLecture = {
      id: `lec-${Date.now()}`,
      teacherId: teacherProfileId,
      batchId,
      title,
      description: description || '',
      level: level || 'A1',
      videoUrl: videoUrl || '',
      durationMinutes: Number(durationMinutes) || 45,
      scheduledFor: scheduledFor || new Date().toISOString(),
      isLive: Boolean(isLive),
      meetingUrl: meetingUrl || '',
      fileSize: fileSize || (req.file ? `${(req.file.size / (1024 * 1024)).toFixed(1)} MB` : undefined),
      originalFilename: originalFilename || (req.file ? req.file.originalname : undefined),
      status: 'PUBLISHED',
      createdAt: new Date().toISOString()
    };

    store.teacherLectures.unshift(newLecture);

    // Notify batch students of new lecture
    const batchMembers = store.batchMemberships.filter(bm => bm.batchId === batchId && (!bm.status || bm.status === 'ACTIVE'));
    batchMembers.forEach(bm => {
      store.notifications.push({
        id: `notif-${Date.now()}-${bm.userId}`,
        userId: bm.userId,
        title: isLive ? 'Neue Live-Sitzung geplant' : 'Neue Video-Vorlesung verfügbar',
        message: `${newLecture.title} has been published by your instructor.`,
        type: 'INFO',
        linkUrl: '/student/materials',
        isRead: false,
        createdAt: new Date().toISOString()
      });
    });

    return res.status(201).json({ success: true, message: 'Lecture created successfully.', lecture: newLecture });
  } catch (error) {
    next(error);
  }
}

export async function deleteTeacherLecture(req: Request, res: Response, next: NextFunction) {
  try {
    const { lectureId } = req.params;
    const teacherProfileId = resolveTeacherProfileId(req);

    if (isDatabaseConnected) {
      const asset = await prisma.driveAsset.findFirst({
        where: {
          id: lectureId,
          type: 'TEACHER_LECTURE',
          ...(req.user?.role === UserRole.ADMIN ? {} : { teacherProfileId })
        }
      });
      if (!asset) return next(new AppError('Lecture not found or unauthorized to delete.', 404));
      let warning: string | undefined;
      try {
        if (asset.driveFileId) await removeStoredFile(driveFileUrl(asset.driveFileId));
      } catch (error: any) {
        // An old Drive asset can still be listed after the academy's Drive
        // connection is removed. Keep it deletable from the site in that case.
        if (error?.statusCode !== 503) throw error;
        warning = 'Lecture removed from DeutschWelt, but its Google Drive file could not be moved to trash. Ask an admin to reconnect Drive and remove the file.';
        console.warn('[Teacher lecture] Drive cleanup needed after deletion:', asset.id, error.message);
      }
      await prisma.driveAsset.delete({ where: { id: asset.id } });
      return res.json({ success: true, message: 'Lecture deleted successfully.', ...(warning ? { warning } : {}) });
    }

    const index = store.teacherLectures.findIndex(l => l.id === lectureId && (l.teacherId === teacherProfileId || req.user?.role === UserRole.ADMIN));
    if (index === -1) {
      return next(new AppError('Lecture not found or unauthorized to delete.', 404));
    }

    const [deleted] = store.teacherLectures.splice(index, 1);

    await removeStoredFile(deleted?.videoUrl);

    return res.json({ success: true, message: 'Lecture deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

/**
 * 9. TEACHER STUDY MATERIALS & WORKSHEETS
 * Teacher can upload worksheets, grammar cheat sheets, and practice PDFs to their batches.
 */
export async function getTeacherMaterials(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);

    if (isDatabaseConnected) {
      const [stored, local] = await Promise.all([
        prisma.driveAsset.findMany({
          where: {
            type: 'TEACHER_MATERIAL',
            OR: [{ batchId: { in: assignedBatchIds } }, { teacherProfileId }]
          },
          include: { batch: true },
          orderBy: { createdAt: 'desc' }
        }),
        Promise.resolve(store.teacherMaterials.filter(m =>
          (assignedBatchIds.includes(m.batchId) || m.teacherId === teacherProfileId) && !m.fileUrl?.startsWith('/api/v1/files/')
        ).map(m => ({ ...m, batch: store.batches.find(b => b.id === m.batchId) })))
      ]);
      return res.json({ success: true, materials: [...stored.map(driveAssetToMaterial), ...local] });
    }

    const materials = store.teacherMaterials
      .filter(m => assignedBatchIds.includes(m.batchId) || m.teacherId === teacherProfileId)
      .map(m => ({
        ...m,
        batch: store.batches.find(b => b.id === m.batchId)
      }));

    return res.json({ success: true, materials });
  } catch (error) {
    next(error);
  }
}

export async function createTeacherMaterial(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, category, description, batchId, level } = req.body;
    let fileUrl = req.body.fileUrl || '';
    let fileType = req.body.fileType || 'PDF';
    let fileSize = req.body.fileSize || '1.0 MB';

    const teacherProfileId = resolveTeacherProfileId(req);
    if (!title || !batchId) {
      await discardTemporaryUpload(req.file);
      return next(new AppError('Material title and target batch are required.', 400));
    }
    if (!req.file && (typeof fileUrl !== 'string' || !/^https?:\/\/[^\s]+$/i.test(fileUrl))) {
      return next(new AppError('Upload a file or provide a valid public URL for this material.', 400));
    }
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    if (req.user?.role !== UserRole.ADMIN && !assignedBatchIds.includes(batchId)) {
      await discardTemporaryUpload(req.file);
      return next(new AppError('You can only publish materials to your assigned batches.', 403));
    }

    let storedUpload: Awaited<ReturnType<typeof persistUploadedFile>> | null = null;

    if (req.file) {
      storedUpload = await persistUploadedFile(req.file);
      fileUrl = storedUpload.fileUrl;
      fileSize = `${(storedUpload.sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
      const ext = path.extname(storedUpload.fileName).replace('.', '').toUpperCase();
      if (ext) fileType = ext;
    }

    if (isDatabaseConnected) {
      let asset;
      try {
        asset = await prisma.driveAsset.create({
          data: {
            driveFileId: storedUpload?.driveFileId || null,
            externalUrl: storedUpload?.driveFileId ? null : fileUrl,
            type: 'TEACHER_MATERIAL',
            ownerId: req.user!.id,
            teacherProfileId,
            batchId,
            title,
            description: description || '',
            fileName: storedUpload?.fileName || title,
            mimeType: storedUpload?.mimeType || 'text/uri-list',
            sizeBytes: BigInt(storedUpload?.sizeBytes || 0),
            level: level || 'A1',
            category: category || 'WORKSHEET'
          },
          include: { batch: true }
        });
      } catch (error) {
        if (storedUpload?.driveFileId) await trashDriveFile(storedUpload.driveFileId).catch(() => undefined);
        throw error;
      }
      return res.status(201).json({
        success: true,
        message: storedUpload ? 'Material uploaded and saved to Google Drive.' : 'Material published successfully.',
        material: driveAssetToMaterial(asset)
      });
    }

    const newMaterial = {
      id: `mat-${Date.now()}`,
      teacherId: teacherProfileId,
      batchId,
      title,
      category: category || 'WORKSHEET',
      description: description || '',
      fileUrl,
      fileType: fileType.toUpperCase(),
      fileSize,
      level: level || 'A1',
      createdAt: new Date().toISOString()
    };

    store.teacherMaterials.unshift(newMaterial);

    // Notify batch students of new study material
    const batchMembers = store.batchMemberships.filter(bm => bm.batchId === batchId && (!bm.status || bm.status === 'ACTIVE'));
    batchMembers.forEach(bm => {
      store.notifications.push({
        id: `notif-${Date.now()}-${bm.userId}`,
        userId: bm.userId,
        title: 'Neues Unterrichtsmaterial verfügbar',
        message: `${newMaterial.title} has been uploaded to your course files.`,
        type: 'INFO',
        linkUrl: '/student/materials',
        isRead: false,
        createdAt: new Date().toISOString()
      });
    });

    return res.status(201).json({ success: true, message: 'Material uploaded successfully.', material: newMaterial });
  } catch (error) {
    next(error);
  }
}

export async function deleteTeacherMaterial(req: Request, res: Response, next: NextFunction) {
  try {
    const { materialId } = req.params;
    const teacherProfileId = resolveTeacherProfileId(req);

    if (isDatabaseConnected) {
      const asset = await prisma.driveAsset.findFirst({
        where: {
          id: materialId,
          type: 'TEACHER_MATERIAL',
          ...(req.user?.role === UserRole.ADMIN ? {} : { teacherProfileId })
        }
      });
      if (!asset) return next(new AppError('Material not found or unauthorized to delete.', 404));
      if (asset.driveFileId) await removeStoredFile(driveFileUrl(asset.driveFileId));
      await prisma.driveAsset.delete({ where: { id: asset.id } });
      return res.json({ success: true, message: 'Material deleted successfully.' });
    }

    const index = store.teacherMaterials.findIndex(m => m.id === materialId && (m.teacherId === teacherProfileId || req.user?.role === UserRole.ADMIN));
    if (index === -1) {
      return next(new AppError('Material not found or unauthorized to delete.', 404));
    }

    const [deleted] = store.teacherMaterials.splice(index, 1);

    await removeStoredFile(deleted?.fileUrl);

    return res.json({ success: true, message: 'Material deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

/**
 * 10. BATCH NOTICEBOARD ANNOUNCEMENTS
 */
export async function getTeacherAnnouncements(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);

    const announcements = store.batchAnnouncements
      .filter(a => assignedBatchIds.includes(a.batchId) || a.teacherId === teacherProfileId)
      .map(a => ({
        ...a,
        batch: store.batches.find(b => b.id === a.batchId)
      }));

    return res.json({ success: true, announcements });
  } catch (error) {
    next(error);
  }
}

export async function createBatchAnnouncement(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, content, batchId } = req.body;
    const teacherProfileId = resolveTeacherProfileId(req);

    if (!title || !content || !batchId) {
      return next(new AppError('Title, content, and batchId are required.', 400));
    }

    const announcement = {
      id: `anc-${Date.now()}`,
      teacherId: teacherProfileId,
      batchId,
      title,
      content,
      createdAt: new Date().toISOString()
    };

    store.batchAnnouncements.unshift(announcement);

    // Send notifications to all batch students
    const batchMembers = store.batchMemberships.filter(bm => bm.batchId === batchId && (!bm.status || bm.status === 'ACTIVE'));
    batchMembers.forEach(bm => {
      store.notifications.push({
        id: `notif-${Date.now()}-${bm.userId}`,
        userId: bm.userId,
        title: `Mitteilung: ${title}`,
        message: content.substring(0, 120),
        type: 'INFO',
        linkUrl: '/student/materials',
        isRead: false,
        createdAt: new Date().toISOString()
      });
    });

    return res.status(201).json({ success: true, message: 'Announcement posted.', announcement });
  } catch (error) {
    next(error);
  }
}

/**
 * 11. ENROLL STUDENT INTO TEACHER'S BATCH
 */
export async function enrollStudentInBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const { batchId } = req.params;
    const normalizedEmail = String(req.body?.studentEmail || '').toLowerCase().trim();
    if (!normalizedEmail) {
      return next(new AppError('Student email is required.', 400));
    }

    if (isDatabaseConnected) {
      const teacherProfileId = resolveTeacherProfileId(req);
      const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
      if (req.user?.role !== UserRole.ADMIN && !assignedBatchIds.includes(batchId)) {
        return next(new AppError('You can only enroll students into your assigned batches.', 403));
      }

      const batch = await prisma.teacherBatch.findUnique({
        where: { id: batchId },
        include: { _count: { select: { memberships: { where: { status: 'ACTIVE' } } } } }
      });
      if (!batch) {
        return next(new AppError('Batch not found.', 404));
      }

      const student = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (!student || student.role !== UserRole.STUDENT) {
        return next(new AppError('Student with this email address does not exist.', 404));
      }

      const existing = await prisma.batchMembership.findUnique({
        where: { batchId_userId: { batchId, userId: student.id } }
      });
      if (existing && existing.status === 'ACTIVE') {
        return next(new AppError('Student is already enrolled in this batch.', 400));
      }

      if (batch._count.memberships >= batch.maxStudents) {
        return next(new AppError('This batch has reached its maximum student capacity.', 409));
      }

      const membership = existing
        ? await prisma.batchMembership.update({
            where: { id: existing.id },
            data: { status: 'ACTIVE', joinedAt: new Date() }
          })
        : await prisma.batchMembership.create({
            data: { batchId, userId: student.id, status: 'ACTIVE' }
          });

      return res.status(201).json({
        success: true,
        message: `${student.firstName} ${student.lastName} enrolled successfully.`,
        membership
      });
    }

    const student = store.users.find(u => u.email.toLowerCase() === normalizedEmail && u.role === UserRole.STUDENT);
    if (!student) {
      return next(new AppError('Student with this email address does not exist.', 404));
    }

    const alreadyInBatch = store.batchMemberships.some(bm => bm.batchId === batchId && bm.userId === student.id && (!bm.status || bm.status === 'ACTIVE'));
    if (alreadyInBatch) {
      return next(new AppError('Student is already enrolled in this batch.', 400));
    }

    const newMembership = {
      id: `bm-${Date.now()}`,
      batchId,
      userId: student.id,
      status: 'ACTIVE',
      joinedAt: new Date().toISOString()
    };
    const previousMembership = store.batchMemberships.find(bm => bm.batchId === batchId && bm.userId === student.id);
    if (previousMembership) Object.assign(previousMembership, { status: 'ACTIVE', joinedAt: new Date().toISOString() });
    else store.batchMemberships.push(newMembership);

    return res.status(201).json({ success: true, message: `${student.firstName} ${student.lastName} enrolled successfully.`, membership: newMembership });
  } catch (error) {
    next(error);
  }
}

export async function getTeacherSchedule(req: Request, res: Response, next: NextFunction) {
  try {
    const teacherProfileId = resolveTeacherProfileId(req);
    const assignedBatchIds = await getAssignedBatchIds(teacherProfileId, req.user!.id);
    if (!isDatabaseConnected) return res.json({ success: true, upcomingSessions: [], cancelledSessions: [], stats: { activeStudents: 0, upcomingCount: 0, taughtHoursMonth: 0 } });
    const [upcomingSessions, activeStudents, taught] = await Promise.all([
      prisma.liveClass.findMany({ where: { teacherProfileId, startsAt: { gte: new Date() } }, orderBy: { startsAt: 'asc' }, include: { batch: { select: { name: true } } } }),
      prisma.batchMembership.count({ where: { batchId: { in: assignedBatchIds }, status: 'ACTIVE' } }),
      prisma.liveClass.aggregate({ where: { teacherProfileId, startsAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } }, _sum: { durationMinutes: true } })
    ]);
    return res.json({ success: true, upcomingSessions, cancelledSessions: [], stats: { activeStudents, upcomingCount: upcomingSessions.length, taughtHoursMonth: Math.round((taught._sum.durationMinutes || 0) / 60) } });
  } catch (error) {
    next(error);
  }
}

export async function createTeacherLessonReport(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentName, lessonTopic, rating, notes } = req.body;
    const report = {
      id: `rep-${Date.now()}`,
      teacherId: resolveTeacherProfileId(req),
      studentName: studentName || 'Elena Rostova',
      lessonTopic: lessonTopic || 'Alltagskommunikation A1',
      date: new Date().toISOString(),
      rating: Number(rating) || 5,
      notes: notes || 'Sehr gute Aussprache und Konzentration im Unterricht.'
    };
    store.lessonReports.push(report);
    return res.status(201).json({ success: true, report });
  } catch (error) {
    next(error);
  }
}

export async function getTeacherAttendance(req: Request, res: Response, next: NextFunction) {
  try {
    return res.json({
      success: true,
      attendance: store.attendance || []
    });
  } catch (error) {
    next(error);
  }
}

export async function recordTeacherAttendance(req: Request, res: Response, next: NextFunction) {
  try {
    const { batchId, date, records } = req.body;
    const batch = store.batches.find(b => b.id === batchId) || store.batches[0];
    const newEntry = {
      id: `att-${Date.now()}`,
      batchId: batch.id,
      batchName: batch.name,
      date: date || new Date().toISOString().split('T')[0],
      totalEnrolled: Array.isArray(records) ? records.length : 15,
      presentCount: Array.isArray(records) ? records.filter((r: any) => r.status === 'PRESENT').length : 14,
      attendanceRate: 95,
      students: records || []
    };
    store.attendance.push(newEntry);
    return res.json({ success: true, attendance: newEntry });
  } catch (error) {
    next(error);
  }
}
