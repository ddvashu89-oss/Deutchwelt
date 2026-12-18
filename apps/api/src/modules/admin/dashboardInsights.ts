import { Request, Response, NextFunction } from 'express';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { AppError } from '../../middleware/errorHandler.js';

type Course = { id: string; title: string; level: string; status: string; units: { lessons: { status: string; contentBlocks?: unknown[]; exercises?: unknown[] }[] }[] };
type Batch = { id: string; name: string; level: string; maxStudents: number; isActive: boolean; startDate: Date | string; activeCount: number; teachers: string[]; nextClass?: Date | string | null; averageProgress?: number };
type Student = { id: string; name: string; level: string; approved: boolean; pending?: boolean; batches: number; joined: Date | string; activity: (Date | string)[]; started: boolean; lowScore: boolean };

export function summarizeDashboard(input: { courses: Course[]; batches: Batch[]; students: Student[]; applications: { status: string }[]; enquiries: { status: string }[]; examReviews: number; writingReviews: number; speakingReviews: number }, now = new Date()) {
  const day = 86400000;
  const inactiveCutoff = now.getTime() - 14 * day;
  const courses = input.courses.map(course => {
    const lessons = course.units.flatMap(unit => unit.lessons);
    const publishedLessons = lessons.filter(lesson => lesson.status === 'PUBLISHED');
    const hasContent = (lesson: Course['units'][number]['lessons'][number]) => Boolean(lesson.contentBlocks?.length || lesson.exercises?.length);
    return { id: course.id, title: course.title, level: course.level, status: course.status,
      publishedLessons: publishedLessons.length, draftLessons: lessons.length - publishedLessons.length,
      emptyLessons: publishedLessons.filter(lesson => !hasContent(lesson)).length,
      ready: course.status === 'PUBLISHED' && publishedLessons.length > 0 && publishedLessons.every(hasContent) };
  });
  const students = input.students.filter(student => student.approved).map(student => {
    const lastActivity = student.activity.length ? Math.max(...student.activity.map(value => +new Date(value))) : 0;
    return { id: student.id, name: student.name, level: student.level, batches: student.batches,
      lastActivity: lastActivity ? new Date(lastActivity).toISOString() : null,
      inactive: student.started && lastActivity > 0 && lastActivity < inactiveCutoff,
      neverStarted: !student.started && +new Date(student.joined) < inactiveCutoff,
      lowScore: student.lowScore };
  });
  const batches = input.batches.map(batch => ({ ...batch, remaining: Math.max(0, batch.maxStudents - batch.activeCount) }));
  return { actions: {
    pendingStudents: input.students.filter(student => student.pending ?? !student.approved).length,
    pendingTeachers: input.applications.filter(application => ['SUBMITTED','IN_REVIEW','INTERVIEW_SCHEDULED','INTERVIEWED'].includes(application.status)).length,
    newEnquiries: input.enquiries.filter(enquiry => enquiry.status === 'NEW').length,
    unassignedStudents: students.filter(student => student.batches === 0).length
  }, courses, students: {
    inactiveCount: students.filter(student => student.inactive).length,
    neverStartedCount: students.filter(student => student.neverStarted).length,
    lowScoreCount: students.filter(student => student.lowScore).length,
    attention: students.filter(student => student.inactive || student.neverStarted || student.lowScore).slice(0, 8)
  }, batches, reviews: { exams: input.examReviews, writing: input.writingReviews, speaking: input.speakingReviews } };
}

export async function getDashboardInsights(_req: Request, res: Response, next: NextFunction) {
  try {
    if (!isDatabaseConnected) {
      // The production app never reads the volatile store while its database is unavailable.
      if (process.env.NODE_ENV === 'production') throw new AppError('Dashboard insights unavailable.', 503);
      const students: Student[] = store.users.filter(user => user.role === 'STUDENT').map(user => {
        const profile = store.studentProfiles.find(item => item.userId === user.id);
        const progress = store.lessonProgress.filter(item => item.userId === user.id);
        return { id: user.id, name: `${user.firstName} ${user.lastName}`, level: profile?.currentLevel || 'A1', approved: profile?.registrationStatus === 'APPROVED', pending: profile?.registrationStatus === 'PENDING_APPROVAL', joined: user.createdAt,
          batches: store.batchMemberships.filter(item => item.userId === user.id && item.status === 'ACTIVE').length,
          activity: progress.map(item => item.updatedAt || item.completedAt).filter(Boolean), started: progress.length > 0,
          lowScore: false };
      });
      const courses = store.courses.map(course => ({ ...course, units: store.units.filter(unit => unit.courseId === course.id).map(unit => ({ lessons: store.lessons.filter(lesson => lesson.unitId === unit.id) })) }));
      const batches: Batch[] = store.batches.map(batch => ({ ...batch, activeCount: store.batchMemberships.filter(item => item.batchId === batch.id && item.status === 'ACTIVE').length,
        teachers: store.teacherBatchAssignments.filter(item => item.batchId === batch.id).map(item => { const profile = store.teacherProfiles.find(profile => profile.id === item.teacherId); const user = store.users.find(user => user.id === profile?.userId); return user ? `${user.firstName} ${user.lastName}` : 'Teacher'; }) }));
      return res.json({ success: true, insights: summarizeDashboard({ courses, batches, students, applications: store.teacherApplications, enquiries: store.enquiries, examReviews: 0, writingReviews: 0, speakingReviews: 0 }) });
    }

    const [courses, batches, users, applications, enquiries, examReviews, writingReviews, speakingReviews] = await Promise.all([
      prisma.course.findMany({ orderBy: { order: 'asc' }, select: { id: true, title: true, level: true, status: true,
        units: { select: { lessons: { select: { status: true, contentBlocks: { select: { id: true } }, exercises: { select: { id: true } } } } } } } }),
      prisma.teacherBatch.findMany({ orderBy: { startDate: 'desc' }, select: { id: true, name: true, level: true, maxStudents: true, isActive: true, startDate: true,
        memberships: { where: { status: 'ACTIVE' }, select: { id: true } },
        teachers: { select: { teacher: { select: { user: { select: { firstName: true, lastName: true } } } } } },
        liveClasses: { where: { startsAt: { gte: new Date() } }, orderBy: { startsAt: 'asc' }, take: 1, select: { startsAt: true } } } }),
      prisma.user.findMany({ where: { role: 'STUDENT', isActive: true }, select: { id: true, firstName: true, lastName: true, createdAt: true,
        studentProfile: { select: { currentLevel: true, registrationStatus: true } },
        batchMemberships: { where: { status: 'ACTIVE' }, select: { batchId: true } },
        enrollments: { where: { status: { in: ['ACTIVE','COMPLETED'] } }, select: { progressPercentage: true, course: { select: { level: true } } } },
        lessonProgresses: { orderBy: { updatedAt: 'desc' }, take: 1, select: { updatedAt: true } },
        exerciseAttempts: { orderBy: { startedAt: 'desc' }, take: 1, select: { startedAt: true } },
        assignmentSubmissions: { orderBy: { submittedAt: 'desc' }, take: 1, select: { submittedAt: true } },
        speakingAttempts: { orderBy: { submittedAt: 'desc' }, take: 1, select: { submittedAt: true } },
        examAttempts: { orderBy: { startedAt: 'desc' }, take: 1, select: { startedAt: true, status: true, percentage: true, exam: { select: { passPercent: true } } } } } }),
      prisma.teacherApplication.findMany({ select: { status: true } }),
      prisma.contactEnquiry.findMany({ select: { status: true } }),
      prisma.examAttempt.count({ where: { status: 'NEEDS_REVIEW' } }),
      prisma.assignmentSubmission.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
      prisma.speakingAttempt.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } })
    ]);
    const adaptedStudents: Student[] = users.map((user: any) => {
      const exam = user.examAttempts[0];
      return { id: user.id, name: `${user.firstName} ${user.lastName}`, level: user.studentProfile?.currentLevel || 'A1',
        approved: user.studentProfile?.registrationStatus === 'APPROVED', pending: user.studentProfile?.registrationStatus === 'PENDING_APPROVAL', joined: user.createdAt, batches: user.batchMemberships.length,
        activity: [user.lessonProgresses[0]?.updatedAt, user.exerciseAttempts[0]?.startedAt, user.assignmentSubmissions[0]?.submittedAt, user.speakingAttempts[0]?.submittedAt, exam?.startedAt].filter(Boolean),
        started: !!(user.lessonProgresses.length || user.exerciseAttempts.length || user.assignmentSubmissions.length || user.speakingAttempts.length || user.examAttempts.length),
        lowScore: exam?.status === 'GRADED' && exam.percentage !== null && exam.percentage < exam.exam.passPercent };
    });
    const adaptedBatches: Batch[] = batches.map((batch: any) => ({ id: batch.id, name: batch.name, level: batch.level,
      maxStudents: batch.maxStudents, isActive: batch.isActive, startDate: batch.startDate, activeCount: batch.memberships.length,
      teachers: batch.teachers.map((entry: any) => `${entry.teacher.user.firstName} ${entry.teacher.user.lastName}`), nextClass: batch.liveClasses[0]?.startsAt || null,
      averageProgress: (() => { const values = users.filter((user: any) => user.batchMemberships.some((membership: any) => membership.batchId === batch.id))
        .flatMap((user: any) => user.enrollments.filter((enrollment: any) => enrollment.course.level === batch.level).map((enrollment: any) => enrollment.progressPercentage));
        return values.length ? Math.round(values.reduce((sum: number, value: number) => sum + value, 0) / values.length) : 0; })() }));
    return res.json({ success: true, insights: summarizeDashboard({ courses, batches: adaptedBatches, students: adaptedStudents,
      applications, enquiries, examReviews, writingReviews, speakingReviews }) });
  } catch (error) { next(error); }
}

export async function getDashboardReviews(_req: Request, res: Response, next: NextFunction) {
  try {
    if (!isDatabaseConnected) {
      if (process.env.NODE_ENV === 'production') throw new AppError('Review queue unavailable.', 503);
      return res.json({ success: true, reviews: { exams: [], writing: [], speaking: [] } });
    }
    const [exams, writing, speaking] = await Promise.all([
      prisma.examAttempt.findMany({ where: { status: 'NEEDS_REVIEW' }, take: 30, orderBy: { submittedAt: 'asc' },
        select: { id: true, examId: true, submittedAt: true, exam: { select: { title: true, batch: { select: { name: true } }, teacher: { select: { user: { select: { firstName: true, lastName: true } } } } } }, user: { select: { firstName: true, lastName: true } } } }),
      prisma.assignmentSubmission.findMany({ where: { status: { in: ['SUBMITTED','UNDER_REVIEW'] } }, take: 30, orderBy: { submittedAt: 'asc' },
        select: { id: true, submittedAt: true, assignment: { select: { title: true, teacher: { select: { user: { select: { firstName: true, lastName: true } } } } } }, user: { select: { firstName: true, lastName: true } } } }),
      prisma.speakingAttempt.findMany({ where: { status: { in: ['SUBMITTED','UNDER_REVIEW'] } }, take: 30, orderBy: { submittedAt: 'asc' },
        select: { id: true, submittedAt: true, prompt: { select: { title: true } }, evaluator: { select: { user: { select: { firstName: true, lastName: true } } } }, user: { select: { firstName: true, lastName: true } } } })
    ]);
    const name = (user: any) => user ? `${user.firstName} ${user.lastName}` : 'Unassigned';
    return res.json({ success: true, reviews: {
      exams: exams.map((item: any) => ({ id: item.id, examId: item.examId, title: item.exam.title, batch: item.exam.batch.name, student: name(item.user), teacher: name(item.exam.teacher.user), submittedAt: item.submittedAt })),
      writing: writing.map((item: any) => ({ id: item.id, title: item.assignment.title, student: name(item.user), teacher: name(item.assignment.teacher.user), submittedAt: item.submittedAt })),
      speaking: speaking.map((item: any) => ({ id: item.id, title: item.prompt.title, student: name(item.user), teacher: name(item.evaluator?.user), submittedAt: item.submittedAt }))
    } });
  } catch (error) { next(error); }
}
