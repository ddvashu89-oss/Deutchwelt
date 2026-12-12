import { UserRole } from '@deutschwelt/shared';
import { AuthenticatedUser } from '../middleware/auth.js';
import { isDatabaseConnected, prisma } from './prisma.js';
import { store } from './store.js';

export function resolveTeacherProfileIdForUser(user?: AuthenticatedUser | null): string {
  if (!user) return '';
  if (user.teacherProfile?.id) return user.teacherProfile.id;
  if (user.id === 'user-teacher-1') return 'profile-teacher-1';
  if (user.id === 'user-teacher-2') return 'profile-teacher-2';
  const found = store.teacherProfiles.find(tp => tp.userId === user.id);
  if (found) return found.id;
  return `profile-${user.id}`;
}

export async function getTeacherAssignedBatchIds(teacherProfileId: string, userId: string): Promise<string[]> {
  if (isDatabaseConnected) {
    const assignments = await prisma.teacherBatchAssignment.findMany({
      where: { teacherId: teacherProfileId },
      select: { batchId: true }
    });
    return assignments.map((item: any) => item.batchId);
  }
  return store.teacherBatchAssignments
    .filter(item => item.teacherId === teacherProfileId || item.teacherId === `profile-${userId}`)
    .map(item => item.batchId);
}

/**
 * Resolves the student user IDs whose submissions belong to this teacher's batches.
 * Also supports ADMIN (sees all) and speaking attempts from unassigned students
 * (students not actively placed in any batch yet) when the teacher has active batches.
 */
export async function getTeacherVisibleSpeakingAttempts(user: AuthenticatedUser) {
  if (user.role === UserRole.ADMIN) {
    if (isDatabaseConnected) {
      return prisma.speakingAttempt.findMany({
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
          prompt: true
        },
        orderBy: { submittedAt: 'desc' }
      });
    }
    return [...store.speakingAttempts]
      .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime())
      .map(sa => ({
        ...sa,
        user: store.users.find(u => u.id === sa.userId),
        prompt: store.speakingPrompts.find(p => p.id === sa.promptId)
      }));
  }

  const teacherProfileId = resolveTeacherProfileIdForUser(user);
  const assignedBatchIds = await getTeacherAssignedBatchIds(teacherProfileId, user.id);
  if (assignedBatchIds.length === 0) return [];

  if (isDatabaseConnected) {
    const [allMemberships, allBatchEnrollments, teacherBatches, allBatchesWithTeachers] = await Promise.all([
      prisma.batchMembership.findMany({
        where: { status: 'ACTIVE' },
        select: { userId: true, batchId: true }
      }),
      prisma.enrollment.findMany({
        where: { status: 'ACTIVE', batchId: { not: null } },
        select: { userId: true, batchId: true }
      }),
      prisma.teacherBatch.findMany({
        where: { id: { in: assignedBatchIds }, isActive: true },
        select: { id: true, level: true }
      }),
      prisma.teacherBatch.findMany({
        where: { isActive: true, teachers: { some: {} } },
        select: { level: true }
      })
    ]);

    const assignedSet = new Set(assignedBatchIds);
    const assignedStudentIds = new Set<string>();
    const anyBatchedStudentIds = new Set<string>();

    for (const m of allMemberships) {
      anyBatchedStudentIds.add(m.userId);
      if (assignedSet.has(m.batchId)) assignedStudentIds.add(m.userId);
    }
    for (const e of allBatchEnrollments) {
      if (e.batchId) {
        anyBatchedStudentIds.add(e.userId);
        if (assignedSet.has(e.batchId)) assignedStudentIds.add(e.userId);
      }
    }

    const teacherLevels = new Set(teacherBatches.map((b: any) => b.level));
    const allAssignedLevels = new Set(allBatchesWithTeachers.map((b: any) => b.level));

    const attempts = await prisma.speakingAttempt.findMany({
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        prompt: true
      },
      orderBy: { submittedAt: 'desc' }
    });

    return attempts.filter((att: any) => {
      if (assignedStudentIds.has(att.userId)) return true;
      if (anyBatchedStudentIds.has(att.userId)) return false;
      const promptLevel = att.prompt?.level;
      if (promptLevel && allAssignedLevels.has(promptLevel)) {
        return teacherLevels.has(promptLevel);
      }
      return true;
    });
  }

  const assignedSet = new Set(assignedBatchIds);
  const assignedStudentIds = new Set<string>();
  const anyBatchedStudentIds = new Set<string>();

  for (const bm of store.batchMemberships) {
    if (!bm.status || bm.status === 'ACTIVE') {
      anyBatchedStudentIds.add(bm.userId);
      if (assignedSet.has(bm.batchId)) assignedStudentIds.add(bm.userId);
    }
  }
  for (const enr of store.enrollments) {
    if (enr.batchId && (!enr.status || enr.status === 'ACTIVE')) {
      anyBatchedStudentIds.add(enr.userId);
      if (assignedSet.has(enr.batchId)) assignedStudentIds.add(enr.userId);
    }
  }

  const teacherLevels = new Set(
    store.batches.filter(b => assignedSet.has(b.id) && b.isActive !== false).map(b => b.level)
  );
  const assignedBatchIdsWithTeachers = new Set(store.teacherBatchAssignments.map(a => a.batchId));
  const allAssignedLevels = new Set(
    store.batches.filter(b => assignedBatchIdsWithTeachers.has(b.id) && b.isActive !== false).map(b => b.level)
  );

  return [...store.speakingAttempts]
    .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime())
    .map(sa => ({
      ...sa,
      user: store.users.find(u => u.id === sa.userId),
      prompt: store.speakingPrompts.find(p => p.id === sa.promptId)
    }))
    .filter(att => {
      if (assignedStudentIds.has(att.userId)) return true;
      if (anyBatchedStudentIds.has(att.userId)) return false;
      const promptLevel = att.prompt?.level;
      if (promptLevel && allAssignedLevels.has(promptLevel)) {
        return teacherLevels.has(promptLevel);
      }
      return true;
    });
}

export async function isUserAuthorizedForSpeakingAttempt(user: AuthenticatedUser, attempt: any): Promise<boolean> {
  if (user.role === UserRole.ADMIN || attempt.userId === user.id) return true;
  if (user.role !== UserRole.TEACHER) return false;

  const teacherProfileId = resolveTeacherProfileIdForUser(user);
  const assignedBatchIds = await getTeacherAssignedBatchIds(teacherProfileId, user.id);
  if (assignedBatchIds.length === 0) return false;
  const assignedSet = new Set(assignedBatchIds);

  if (isDatabaseConnected) {
    const [studentMemberships, studentEnrollments, prompt, teacherBatches, allBatchesWithTeachers] = await Promise.all([
      prisma.batchMembership.findMany({
        where: { userId: attempt.userId, status: 'ACTIVE' },
        select: { batchId: true }
      }),
      prisma.enrollment.findMany({
        where: { userId: attempt.userId, status: 'ACTIVE', batchId: { not: null } },
        select: { batchId: true }
      }),
      attempt.prompt?.level
        ? Promise.resolve(attempt.prompt)
        : prisma.speakingPrompt.findUnique({ where: { id: attempt.promptId }, select: { level: true } }),
      prisma.teacherBatch.findMany({
        where: { id: { in: assignedBatchIds }, isActive: true },
        select: { level: true }
      }),
      prisma.teacherBatch.findMany({
        where: { isActive: true, teachers: { some: {} } },
        select: { level: true }
      })
    ]);

    const studentBatchIds = [
      ...studentMemberships.map((m: any) => m.batchId),
      ...studentEnrollments.map((e: any) => e.batchId).filter(Boolean)
    ];

    if (studentBatchIds.length > 0) {
      return studentBatchIds.some(batchId => assignedSet.has(batchId));
    }

    const teacherLevels = new Set(teacherBatches.map((b: any) => b.level));
    const allAssignedLevels = new Set(allBatchesWithTeachers.map((b: any) => b.level));
    if (prompt?.level && allAssignedLevels.has(prompt.level)) {
      return teacherLevels.has(prompt.level);
    }
    return true;
  }

  const studentBatchIds = [
    ...store.batchMemberships
      .filter(item => item.userId === attempt.userId && (!item.status || item.status === 'ACTIVE'))
      .map(item => item.batchId),
    ...store.enrollments
      .filter(item => item.userId === attempt.userId && item.batchId && (!item.status || item.status === 'ACTIVE'))
      .map(item => item.batchId)
  ];

  if (studentBatchIds.length > 0) {
    return studentBatchIds.some(batchId => assignedSet.has(batchId));
  }

  const prompt = attempt.prompt || store.speakingPrompts.find(p => p.id === attempt.promptId);
  const teacherLevels = new Set(
    store.batches.filter(b => assignedSet.has(b.id) && b.isActive !== false).map(b => b.level)
  );
  const assignedBatchIdsWithTeachers = new Set(store.teacherBatchAssignments.map(a => a.batchId));
  const allAssignedLevels = new Set(
    store.batches.filter(b => assignedBatchIdsWithTeachers.has(b.id) && b.isActive !== false).map(b => b.level)
  );

  if (prompt?.level && allAssignedLevels.has(prompt.level)) {
    return teacherLevels.has(prompt.level);
  }
  return true;
}
