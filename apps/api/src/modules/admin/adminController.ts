import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { UserRole, GermanLevel, PublicationStatus, StudentRegistrationStatus } from '@deutschwelt/shared';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { recordAuditLog } from '../../services/auditService.js';
import { AppError } from '../../middleware/errorHandler.js';
import { sendTransactionalEmail } from '../../services/emailDelivery.js';
import { env } from '../../config/env.js';

export async function getAdminAnalytics(req: Request, res: Response, next: NextFunction) {
  try {
    if (env.isProd && !isDatabaseConnected) throw new AppError('Analytics unavailable.', 503);
    if (isDatabaseConnected) {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);

      const [
        totalStudents,
        totalTeachers,
        totalCourses,
        totalEnrollments,
        totalCompletedLessons,
        exerciseAttempts,
        enquiriesCount,
        recentUsers,
        activeStudentsLast30Days,
        levelGroups,
        enrollmentGroups
      ] = await Promise.all([
        prisma.user.count({ where: { role: UserRole.STUDENT } }),
        prisma.user.count({ where: { role: UserRole.TEACHER } }),
        prisma.course.count(),
        prisma.enrollment.count(),
        prisma.lessonProgress.count({ where: { isCompleted: true } }),
        prisma.exerciseAttempt.findMany({ select: { percentage: true } }),
        prisma.contactEnquiry.count(),
        prisma.user.findMany({
          where: { createdAt: { gte: thirtyDaysAgo } },
          select: { createdAt: true }
        }),
        prisma.user.count({ where: { role: UserRole.STUDENT, OR: [{ lessonProgresses: { some: { updatedAt: { gte: thirtyDaysAgo } } } }, { exerciseAttempts: { some: { startedAt: { gte: thirtyDaysAgo } } } }] } }),
        prisma.studentProfile.groupBy({ by: ['currentLevel'], _count: { _all: true } }),
        prisma.enrollment.groupBy({ by: ['courseId'], _count: { _all: true } })
      ]);

      const avgScore = exerciseAttempts.length > 0
        ? Math.round(exerciseAttempts.reduce((acc, c) => acc + c.percentage, 0) / exerciseAttempts.length)
        : null;

      const dateMap: Record<string, number> = {};
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        dateMap[key] = 0;
      }
      for (const u of recentUsers) {
        const key = u.createdAt.toISOString().slice(0, 10);
        if (dateMap[key] !== undefined) dateMap[key]++;
      }

      const registrationTrend = Object.entries(dateMap).map(([date, count]) => ({ date, count }));

      const levelLabel: Record<string, string> = { A1: 'A1 Beginner', A2: 'A2 Elementary', B1: 'B1 Intermediate', B2: 'B2 Upper Intermediate' };
      const [enrolledCourses] = await Promise.all([prisma.course.findMany({ where: { id: { in: enrollmentGroups.map((group: any) => group.courseId) } }, select: { id: true, title: true } })]);
      const courseTitles = new Map(enrolledCourses.map(course => [course.id, course.title]));
      const levelDistribution = levelGroups.map((group: any) => ({ level: levelLabel[group.currentLevel] || group.currentLevel, count: group._count._all }));

      return res.json({
        success: true,
        analytics: {
          totalStudents,
          activeStudentsLast30Days,
          totalTeachers,
          totalCourses,
          totalEnrollments,
          totalCompletedLessons,
          averageExerciseScore: avgScore,
          enquiriesCount,
          registrationTrend,
          levelDistribution,
          courseEnrollmentBreakdown: enrollmentGroups.map((group: any) => ({ courseTitle: courseTitles.get(group.courseId) || 'Course', enrollments: group._count._all }))
        }
      });
    } else {
      const students = store.users.filter(u => u.role === UserRole.STUDENT);
      const teachers = store.users.filter(u => u.role === UserRole.TEACHER);

      return res.json({
        success: true,
        analytics: {
          totalStudents: students.length,
          activeStudentsLast30Days: new Set([...store.lessonProgress.filter(p => new Date(p.updatedAt || p.completedAt || 0).getTime() >= Date.now() - 30 * 86400000).map(p => p.userId), ...store.attempts.filter(a => new Date(a.startedAt).getTime() >= Date.now() - 30 * 86400000).map(a => a.userId)]).size,
          totalTeachers: teachers.length,
          totalCourses: store.courses.length,
          totalEnrollments: store.enrollments.length,
          totalCompletedLessons: store.lessonProgress.filter(progress => progress.isCompleted).length,
          averageExerciseScore: store.attempts.length ? Math.round(store.attempts.reduce((sum, attempt) => sum + attempt.percentage, 0) / store.attempts.length) : null,
          enquiriesCount: store.enquiries.length,
          registrationTrend: [],
          levelDistribution: [],
          courseEnrollmentBreakdown: []
        }
      });
    }
  } catch (error) {
    next(error);
  }
}

export async function getStudents(req: Request, res: Response, next: NextFunction) {
  try {
    const { search, level } = req.query;

    if (isDatabaseConnected) {
      const where: any = { role: UserRole.STUDENT };
      if (search) {
        const term = String(search).trim();
        where.OR = [
          { email: { contains: term } },
          { firstName: { contains: term } },
          { lastName: { contains: term } }
        ];
      }

      const students = await prisma.user.findMany({
        where,
        include: {
          studentProfile: true,
          enrollments: { include: { course: true } },
          batchMemberships: {
            where: { status: 'ACTIVE' },
            include: { batch: { include: { teachers: { include: { teacher: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } } } } } } }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      const safeStudents = students.map((u: any) => {
        const { passwordHash, batchMemberships, ...safe } = u;
        return { ...safe, batches: batchMemberships.map(({ batch }: any) => ({
          id: batch.id,
          name: batch.name,
          level: batch.level,
          teachers: batch.teachers.map(({ teacher }: any) => ({
            id: teacher.user.id,
            name: `${teacher.user.firstName} ${teacher.user.lastName}`,
            email: teacher.user.email
          }))
        })) };
      });
      return res.json({ success: true, students: safeStudents });
    } else {
      let students = store.users.filter(u => u.role === UserRole.STUDENT).map(u => ({
        ...u,
        studentProfile: store.studentProfiles.find(sp => sp.userId === u.id),
        enrollments: store.enrollments.filter(e => e.userId === u.id).map(e => ({
          ...e,
          course: store.courses.find(c => c.id === e.courseId)
        })),
        batches: store.batchMemberships.filter(m => m.userId === u.id && m.status !== 'DROPPED' && m.status !== 'COMPLETED').map(m => {
          const batch = store.batches.find(b => b.id === m.batchId);
          return batch ? {
            id: batch.id,
            name: batch.name,
            level: batch.level,
            teachers: store.teacherBatchAssignments.filter(a => a.batchId === batch.id).flatMap(a => {
              const profile = store.teacherProfiles.find(p => p.id === a.teacherId);
              const teacher = profile && store.users.find(user => user.id === profile.userId);
              return teacher ? [{ id: teacher.id, name: `${teacher.firstName} ${teacher.lastName}`, email: teacher.email }] : [];
            })
          } : null;
        }).filter(Boolean)
      }));

      if (search) {
        const s = String(search).toLowerCase();
        students = students.filter(u => u.email.toLowerCase().includes(s) || u.firstName.toLowerCase().includes(s) || u.lastName.toLowerCase().includes(s));
      }

      const safeStudents = students.map((u: any) => {
        const { passwordHash, ...safe } = u;
        return safe;
      });
      return res.json({ success: true, students: safeStudents });
    }
  } catch (error) {
    next(error);
  }
}

export async function reviewStudentRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;
    const decision = req.body?.decision;
    const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 2000) : '';
    if (!['APPROVE', 'REJECT'].includes(decision)) return next(new AppError('Choose approve or reject.', 400));
    if (decision === 'REJECT' && reviewNote.length < 3) return next(new AppError('Add a short reason so the student knows what to update.', 400));

    let student: any;
    let updatedProfile: any;
    if (isDatabaseConnected) {
      student = await prisma.user.findFirst({ where: { id: studentId, role: UserRole.STUDENT }, include: { studentProfile: true } });
      if (!student?.studentProfile) return next(new AppError('Student registration was not found.', 404));
      if (student.studentProfile.registrationStatus !== StudentRegistrationStatus.PENDING_APPROVAL) {
        return next(new AppError('This registration is not waiting for review.', 409));
      }
      updatedProfile = await prisma.studentProfile.update({
        where: { userId: studentId },
        data: {
          registrationStatus: decision === 'APPROVE' ? StudentRegistrationStatus.APPROVED : StudentRegistrationStatus.REJECTED,
          registrationReviewedAt: new Date(),
          registrationReviewedById: req.user?.id || null,
          registrationReviewNote: decision === 'REJECT' ? reviewNote : null
        }
      });
    } else {
      student = store.users.find(user => user.id === studentId && user.role === UserRole.STUDENT);
      const profile = store.studentProfiles.find(item => item.userId === studentId);
      if (!student || !profile) return next(new AppError('Student registration was not found.', 404));
      if (profile.registrationStatus !== StudentRegistrationStatus.PENDING_APPROVAL) return next(new AppError('This registration is not waiting for review.', 409));
      Object.assign(profile, {
        registrationStatus: decision === 'APPROVE' ? StudentRegistrationStatus.APPROVED : StudentRegistrationStatus.REJECTED,
        registrationReviewedAt: new Date().toISOString(),
        registrationReviewedById: req.user?.id || null,
        registrationReviewNote: decision === 'REJECT' ? reviewNote : null
      });
      updatedProfile = profile;
    }

    await recordAuditLog({
      userId: req.user?.id,
      action: decision === 'APPROVE' ? 'STUDENT_REGISTRATION_APPROVED' : 'STUDENT_REGISTRATION_REJECTED',
      entityType: 'StudentProfile',
      entityId: studentId,
      details: { decision, reviewNote: decision === 'REJECT' ? reviewNote : undefined }
    });

    let emailSent = false;
    try {
      const approved = decision === 'APPROVE';
      emailSent = await sendTransactionalEmail(
        student.email,
        approved ? 'Your DeutschWelt registration is approved' : 'Update your DeutschWelt registration',
        approved ? 'You are approved to begin learning' : 'Your registration needs an update',
        approved ? 'Your student registration has been approved. Sign in to choose a course and start learning.' : `The academy admin left this note: ${reviewNote}. Sign in to update your registration and request review again.`,
        approved ? 'Sign in' : 'Update registration',
        approved ? `${env.FRONTEND_URL}/login` : `${env.FRONTEND_URL}/student/registration`
      );
    } catch (error) {
      console.error('[Registration Review Email] Delivery failed:', error);
    }

    return res.json({ success: true, profile: updatedProfile, emailSent });
  } catch (error) { next(error); }
}

export async function createStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const { firstName, lastName, email, phone, address, password, currentLevel, learningGoal } = req.body;
    if (!firstName || !lastName || !email || !password) {
      return next(new AppError('First name, last name, email, and password are required.', 400));
    }
    if (typeof password !== 'string' || password.length < 12) return next(new AppError('Password must be at least 12 characters.', 400));
    const normalizedEmail = email.toLowerCase().trim();
    const existing = isDatabaseConnected
      ? await prisma.user.findUnique({ where: { email: normalizedEmail } })
      : store.users.find(u => u.email.toLowerCase() === normalizedEmail);

    if (existing) {
      return next(new AppError('A user with this email already exists.', 400));
    }

    const passwordHash = await bcrypt.hash(password, 10);

    if (isDatabaseConnected) {
      const student = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          firstName,
          lastName,
          phone: phone || null,
          role: UserRole.STUDENT,
          isActive: true,
          isEmailVerified: true,
          studentProfile: {
            create: {
              currentLevel: currentLevel || GermanLevel.A1,
              learningGoal: learningGoal || null,
              preferredLanguage: 'en'
            }
          }
        },
        include: { studentProfile: true }
      });

      await recordAuditLog({
        userId: req.user?.id,
        action: 'CREATE_STUDENT',
        entityType: 'User',
        entityId: student.id,
        details: { email: student.email }
      });

      const { passwordHash: _, ...safeStudent } = student;
      return res.status(201).json({ success: true, message: 'Student created successfully.', student: safeStudent });
    } else {
      const student = {
        id: `student-${Date.now()}`,
        email: normalizedEmail,
        passwordHash,
        firstName,
        lastName,
        phone: phone || '',
        address: address || '',
        role: UserRole.STUDENT,
        isActive: true,
        isEmailVerified: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const sp = {
        id: `profile-${Date.now()}`,
        userId: student.id,
        currentLevel: currentLevel || GermanLevel.A1,
        learningGoal: learningGoal || '',
        preferredLanguage: 'en',
        dailyGoalMinutes: 20,
        streakCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      store.users.unshift(student);
      store.studentProfiles.unshift(sp);

      // Auto-enroll created student into course
      const targetLevel = currentLevel || GermanLevel.A1;
      const matchingCourse = store.courses.find(c => c.level === targetLevel) || store.courses[0];
      if (matchingCourse) {
        store.enrollments.push({
          id: `enr-${Date.now()}`,
          userId: student.id,
          courseId: matchingCourse.id,
          enrolledAt: new Date().toISOString(),
          status: 'ACTIVE',
          progressPercentage: 0
        });
      }

      // Auto-assign to cohort batch
      const matchingBatch = store.batches.find(b => b.level === targetLevel) || store.batches[0];
      if (matchingBatch) {
        store.batchMemberships.push({
          id: `bm-${Date.now()}`,
          batchId: matchingBatch.id,
          userId: student.id,
          joinedAt: new Date().toISOString()
        });
      }

      const { passwordHash: _ph, ...safeMemStudent } = student;
      return res.status(201).json({ success: true, message: 'Student created successfully.', student: { ...safeMemStudent, studentProfile: sp } });
    }
  } catch (error) {
    next(error);
  }
}

export async function updateStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;
    const { firstName, lastName, email, phone, address, currentLevel, learningGoal, isActive } = req.body;

    if (isDatabaseConnected) {
      const updated = await prisma.user.update({
        where: { id: studentId },
        data: {
          firstName: firstName !== undefined ? firstName : undefined,
          lastName: lastName !== undefined ? lastName : undefined,
          email: email ? email.toLowerCase().trim() : undefined,
          phone: phone !== undefined ? phone : undefined,
          isActive: isActive !== undefined ? Boolean(isActive) : undefined,
          studentProfile: {
            upsert: {
              create: { currentLevel: currentLevel || GermanLevel.A1, learningGoal: learningGoal || null },
              update: { currentLevel: currentLevel || undefined, learningGoal: learningGoal !== undefined ? learningGoal : undefined }
            }
          }
        },
        include: { studentProfile: true }
      });
      return res.json({ success: true, message: 'Student updated successfully.', student: updated });
    } else {
      const student = store.users.find(u => u.id === studentId);
      if (!student) return next(new AppError('Student not found.', 404));

      if (firstName !== undefined) student.firstName = firstName;
      if (lastName !== undefined) student.lastName = lastName;
      if (email !== undefined) student.email = email.toLowerCase().trim();
      if (phone !== undefined) student.phone = phone;
      if (address !== undefined) student.address = address;
      if (isActive !== undefined) student.isActive = Boolean(isActive);
      student.updatedAt = new Date().toISOString();

      let sp = store.studentProfiles.find(p => p.userId === studentId);
      if (sp) {
        if (currentLevel !== undefined) sp.currentLevel = currentLevel;
        if (learningGoal !== undefined) sp.learningGoal = learningGoal;
        sp.updatedAt = new Date().toISOString();
      } else {
        sp = {
          id: `profile-${Date.now()}`,
          userId: studentId,
          currentLevel: currentLevel || GermanLevel.A1,
          learningGoal: learningGoal || '',
          preferredLanguage: 'en',
          dailyGoalMinutes: 20,
          streakCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        store.studentProfiles.push(sp);
      }
      return res.json({ success: true, message: 'Student updated successfully.', student: { ...student, studentProfile: sp } });
    }
  } catch (error) {
    next(error);
  }
}

export async function deleteStudent(req: Request, res: Response, next: NextFunction) {
  try {
    const { studentId } = req.params;

    if (isDatabaseConnected) {
      await prisma.user.delete({ where: { id: studentId } });
      return res.json({ success: true, message: 'Student deleted successfully.' });
    } else {
      const idx = store.users.findIndex(u => u.id === studentId);
      if (idx === -1) return next(new AppError('Student not found.', 404));
      store.users.splice(idx, 1);
      store.studentProfiles = store.studentProfiles.filter(p => p.userId !== studentId);
      store.enrollments = store.enrollments.filter(e => e.userId !== studentId);
      store.batchMemberships = store.batchMemberships.filter(bm => bm.userId !== studentId);
      return res.json({ success: true, message: 'Student deleted successfully.' });
    }
  } catch (error) {
    next(error);
  }
}

export async function getTeachers(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const teachers = await prisma.user.findMany({
        where: { role: UserRole.TEACHER },
        include: {
          teacherProfile: {
            include: {
              batchAssignments: { include: { batch: { include: { memberships: { where: { status: 'ACTIVE' } } } } } },
              assignmentsCreated: true
            }
          }
        }
      });
      const safeTeachers = teachers.map((u: any) => {
        const { passwordHash, ...safe } = u;
        const assignments = u.teacherProfile?.batchAssignments || [];
        const batches = assignments.map((assignment: any) => {
          const { memberships, ...batch } = assignment.batch;
          return { ...batch, enrolledCount: memberships.length };
        });
        const studentIds = assignments.flatMap((assignment: any) =>
          assignment.batch.memberships.map((membership: any) => membership.userId)
        );
        return { ...safe, batches, totalStudents: new Set(studentIds).size };
      });
      return res.json({ success: true, teachers: safeTeachers });
    } else {
      const teachers = store.users.filter(u => u.role === UserRole.TEACHER).map(u => {
        const tp = store.teacherProfiles.find(p => p.userId === u.id);
        const myTbas = store.teacherBatchAssignments.filter(tba => tba.teacherId === tp?.id);
        const myBatches = store.batches.filter(b => myTbas.some(t => t.batchId === b.id));
        const studentUserIds = new Set(
          store.batchMemberships
            .filter(bm => myBatches.some(b => b.id === bm.batchId) && (!bm.status || bm.status === 'ACTIVE'))
            .map(bm => bm.userId)
        );

        return {
          ...u,
          teacherProfile: tp,
          batches: myBatches,
          totalStudents: studentUserIds.size
        };
      });
      const safeTeachers = teachers.map((u: any) => {
        const { passwordHash, ...safe } = u;
        return safe;
      });
      return res.json({ success: true, teachers: safeTeachers });
    }
  } catch (error) {
    next(error);
  }
}

export async function createTeacher(req: Request, res: Response, next: NextFunction) {
  try {
    const { firstName, lastName, email, phone, password, bio, qualifications, specialization, batchIds = [] } = req.body;
    if (!firstName || !lastName || typeof email !== 'string' || !email.trim() || typeof password !== 'string' || password.length < 12) {
      return next(new AppError('First name, last name, email, and a password of at least 12 characters are required.', 400));
    }
    const normalizedEmail = email.toLowerCase().trim();

    const passwordHash = await bcrypt.hash(password, 10);

    if (isDatabaseConnected) {
      const teacher = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          firstName,
          lastName,
          phone,
          role: UserRole.TEACHER,
          isActive: true,
          isEmailVerified: true,
          teacherProfile: {
            create: {
              bio,
              qualifications,
              specialization,
              maxBatches: 5
            }
          }
        },
        include: { teacherProfile: true }
      });

      if (batchIds && batchIds.length > 0 && teacher.teacherProfile) {
        for (const bId of batchIds) {
          await prisma.teacherBatchAssignment.create({
            data: {
              batchId: bId,
              teacherId: teacher.teacherProfile.id,
              isPrimary: true
            }
          });
        }
      }

      await recordAuditLog({
        userId: req.user?.id,
        action: 'CREATE_TEACHER',
        entityType: 'User',
        entityId: teacher.id,
        details: { email: teacher.email, assignedBatches: batchIds }
      });

      const { passwordHash: _, ...safeTeacher } = teacher;
      return res.status(201).json({ success: true, message: 'Teacher created successfully.', teacher: safeTeacher });
    } else {
      const teacher = {
        id: `teacher-${Date.now()}`,
        email: normalizedEmail,
        passwordHash,
        firstName,
        lastName,
        phone,
        role: UserRole.TEACHER,
        isActive: true,
        isEmailVerified: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const tp = {
        id: `profile-${Date.now()}`,
        userId: teacher.id,
        bio,
        qualifications,
        specialization,
        maxBatches: 5,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      store.users.push(teacher);
      store.teacherProfiles.push(tp);

      if (batchIds && batchIds.length > 0) {
        for (const bId of batchIds) {
          store.teacherBatchAssignments.push({
            id: `tba-${Date.now()}-${bId}`,
            batchId: bId,
            teacherId: tp.id,
            isPrimary: true,
            assignedAt: new Date().toISOString()
          });
        }
      }

      const { passwordHash: _ph, ...safeMemTeacher } = teacher;
      return res.status(201).json({ success: true, message: 'Teacher created successfully.', teacher: { ...safeMemTeacher, teacherProfile: tp } });
    }
  } catch (error) {
    next(error);
  }
}

export async function assignTeacherToBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const { teacherId } = req.params;
    const { batchId } = req.body;

    if (isDatabaseConnected) {
      const teacher = await prisma.user.findFirst({ where: { id: teacherId, role: UserRole.TEACHER }, include: { teacherProfile: true } });
      if (!teacher?.teacherProfile) return next(new AppError('Teacher profile not found.', 404));
      const batch = await prisma.teacherBatch.findUnique({ where: { id: batchId } });
      if (!batch) return next(new AppError('Batch not found.', 404));
      await prisma.teacherBatchAssignment.upsert({
        where: { batchId_teacherId: { batchId, teacherId: teacher.teacherProfile.id } },
        create: { batchId, teacherId: teacher.teacherProfile.id, isPrimary: true },
        update: {}
      });
      return res.json({ success: true, message: 'Teacher assigned to batch successfully.' });
    }

    const tp = store.teacherProfiles.find(p => p.userId === teacherId || p.id === teacherId);
    if (!tp) return next(new AppError('Teacher profile not found.', 404));

    const existing = store.teacherBatchAssignments.find(tba => tba.teacherId === tp.id && tba.batchId === batchId);
    if (!existing) {
      store.teacherBatchAssignments.push({
        id: `tba-${Date.now()}`,
        batchId,
        teacherId: tp.id,
        isPrimary: true,
        assignedAt: new Date().toISOString()
      });
    }

    return res.json({ success: true, message: 'Teacher assigned to batch successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function unassignTeacherFromBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const { teacherId, batchId } = req.params;
    if (isDatabaseConnected) {
      const teacher = await prisma.user.findFirst({ where: { id: teacherId, role: UserRole.TEACHER }, include: { teacherProfile: true } });
      if (!teacher?.teacherProfile) return next(new AppError('Teacher profile not found.', 404));
      await prisma.teacherBatchAssignment.deleteMany({ where: { batchId, teacherId: teacher.teacherProfile.id } });
      return res.json({ success: true, message: 'Teacher unassigned from batch.' });
    }
    const tp = store.teacherProfiles.find(p => p.userId === teacherId || p.id === teacherId);
    if (!tp) return next(new AppError('Teacher profile not found.', 404));

    const idx = store.teacherBatchAssignments.findIndex(tba => tba.teacherId === tp.id && tba.batchId === batchId);
    if (idx !== -1) {
      store.teacherBatchAssignments.splice(idx, 1);
    }

    return res.json({ success: true, message: 'Teacher unassigned from batch.' });
  } catch (error) {
    next(error);
  }
}

export async function updateTeacher(req: Request, res: Response, next: NextFunction) {
  try {
    const { teacherId } = req.params;
    const { firstName, lastName, email, phone, bio, qualifications, specialization, isActive, batchIds } = req.body;

    if (isDatabaseConnected) {
      const updated = await prisma.user.update({
        where: { id: teacherId },
        data: {
          firstName: firstName !== undefined ? firstName : undefined,
          lastName: lastName !== undefined ? lastName : undefined,
          email: email ? email.toLowerCase().trim() : undefined,
          phone: phone !== undefined ? phone : undefined,
          isActive: isActive !== undefined ? Boolean(isActive) : undefined,
          teacherProfile: {
            upsert: {
              create: { bio, qualifications, specialization, maxBatches: 5 },
              update: { bio, qualifications, specialization }
            }
          }
        },
        include: { teacherProfile: true }
      });
      return res.json({ success: true, message: 'Teacher updated successfully.', teacher: updated });
    } else {
      const teacher = store.users.find(u => u.id === teacherId);
      if (!teacher) return next(new AppError('Teacher not found.', 404));

      if (firstName !== undefined) teacher.firstName = firstName;
      if (lastName !== undefined) teacher.lastName = lastName;
      if (email !== undefined) teacher.email = email.toLowerCase().trim();
      if (phone !== undefined) teacher.phone = phone;
      if (isActive !== undefined) teacher.isActive = Boolean(isActive);
      teacher.updatedAt = new Date().toISOString();

      let tp = store.teacherProfiles.find(p => p.userId === teacherId);
      if (tp) {
        if (bio !== undefined) tp.bio = bio;
        if (qualifications !== undefined) tp.qualifications = qualifications;
        if (specialization !== undefined) tp.specialization = specialization;
        tp.updatedAt = new Date().toISOString();
      }

      if (batchIds && Array.isArray(batchIds)) {
        store.teacherBatchAssignments = store.teacherBatchAssignments.filter(tba => tba.teacherId !== tp?.id);
        for (const bId of batchIds) {
          store.teacherBatchAssignments.push({
            id: `tba-${Date.now()}-${bId}`,
            batchId: bId,
            teacherId: tp?.id || teacherId,
            isPrimary: true,
            assignedAt: new Date().toISOString()
          });
        }
      }

      return res.json({ success: true, message: 'Teacher updated successfully.', teacher: { ...teacher, teacherProfile: tp } });
    }
  } catch (error) {
    next(error);
  }
}

export async function deleteTeacher(req: Request, res: Response, next: NextFunction) {
  try {
    const { teacherId } = req.params;

    if (isDatabaseConnected) {
      await prisma.user.delete({ where: { id: teacherId } });
      return res.json({ success: true, message: 'Teacher deleted successfully.' });
    } else {
      const idx = store.users.findIndex(u => u.id === teacherId);
      if (idx === -1) return next(new AppError('Teacher not found.', 404));
      const tp = store.teacherProfiles.find(p => p.userId === teacherId);
      store.users.splice(idx, 1);
      if (tp) {
        store.teacherProfiles = store.teacherProfiles.filter(p => p.id !== tp.id);
        store.teacherBatchAssignments = store.teacherBatchAssignments.filter(t => t.teacherId !== tp.id);
      }
      return res.json({ success: true, message: 'Teacher deleted successfully.' });
    }
  } catch (error) {
    next(error);
  }
}

export async function getAdminCourses(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const courses = await prisma.course.findMany({
        orderBy: { order: 'asc' },
        include: {
          units: { include: { lessons: true } },
          enrollments: true
        }
      });
      return res.json({ success: true, courses });
    } else {
      const courses = store.courses.map(c => ({
        ...c,
        units: store.units.filter(u => u.courseId === c.id).map(u => ({
          ...u,
          lessons: store.lessons.filter(l => l.unitId === u.id)
        })),
        enrollments: store.enrollments.filter(e => e.courseId === c.id)
      }));
      return res.json({ success: true, courses });
    }
  } catch (error) {
    next(error);
  }
}

export async function createCourse(req: Request, res: Response, next: NextFunction) {
  try {
    const { slug, title, description, level, learningObjectives, estimatedHours, thumbnailUrl, status, order } = req.body;
    const pricePaise = Number.isInteger(Number(req.body?.pricePaise)) ? Math.max(0, Math.min(100000000, Number(req.body.pricePaise))) : 0;

    if (isDatabaseConnected) {
      const course = await prisma.course.create({
        data: {
          slug,
          title,
          description,
          level,
          learningObjectives: learningObjectives || [],
          estimatedHours: Number(estimatedHours) || 40,
          thumbnailUrl,
          status: status || PublicationStatus.PUBLISHED,
          order: Number(order) || 0,
          pricePaise
        }
      });

      await recordAuditLog({
        userId: req.user?.id,
        action: 'CREATE_COURSE',
        entityType: 'Course',
        entityId: course.id,
        details: { title: course.title, level: course.level }
      });

      return res.status(201).json({ success: true, course });
    } else {
      const course = {
        id: `course-${Date.now()}`,
        slug,
        title,
        description,
        level,
        learningObjectives: learningObjectives || [],
        estimatedHours: Number(estimatedHours) || 40,
        thumbnailUrl,
        status: status || PublicationStatus.PUBLISHED,
        order: Number(order) || 0,
        pricePaise,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      store.courses.push(course);
      return res.status(201).json({ success: true, course });
    }
  } catch (error) {
    next(error);
  }
}

export async function updateCourse(req: Request, res: Response, next: NextFunction) {
  try {
    const { courseId } = req.params;
    const { title, slug, description, level, estimatedHours, status, order } = req.body;
    const pricePaise = req.body?.pricePaise !== undefined ? Math.max(0, Math.min(100000000, Math.round(Number(req.body.pricePaise) || 0))) : undefined;

    if (isDatabaseConnected) {
      const course = await prisma.course.update({
        where: { id: courseId },
        data: {
          title,
          slug,
          description,
          level,
          estimatedHours: estimatedHours !== undefined ? Number(estimatedHours) : undefined,
          status,
          order: order !== undefined ? Number(order) : undefined,
          pricePaise
        }
      });
      return res.json({ success: true, message: 'Course updated successfully.', course });
    } else {
      const course = store.courses.find(c => c.id === courseId);
      if (!course) return next(new AppError('Course not found.', 404));

      if (title !== undefined) course.title = title;
      if (slug !== undefined) course.slug = slug;
      if (description !== undefined) course.description = description;
      if (level !== undefined) course.level = level;
      if (estimatedHours !== undefined) course.estimatedHours = Number(estimatedHours);
      if (status !== undefined) course.status = status;
      if (order !== undefined) course.order = Number(order);
      if (pricePaise !== undefined) course.pricePaise = pricePaise;
      course.updatedAt = new Date().toISOString();

      return res.json({ success: true, message: 'Course updated successfully.', course });
    }
  } catch (error) {
    next(error);
  }
}

export async function deleteCourse(req: Request, res: Response, next: NextFunction) {
  try {
    const { courseId } = req.params;

    if (isDatabaseConnected) {
      await prisma.course.delete({ where: { id: courseId } });
      return res.json({ success: true, message: 'Course deleted successfully.' });
    } else {
      const idx = store.courses.findIndex(c => c.id === courseId);
      if (idx === -1) return next(new AppError('Course not found.', 404));
      store.courses.splice(idx, 1);
      return res.json({ success: true, message: 'Course deleted successfully.' });
    }
  } catch (error) {
    next(error);
  }
}

export async function toggleUserActiveStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId } = req.params;

    if (isDatabaseConnected) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return next(new AppError('User not found.', 404));
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { isActive: !user.isActive }
      });

      // If blocked, immediately revoke all active sessions so the student is kicked out in real-time
      if (!updated.isActive) {
        await prisma.session.deleteMany({ where: { userId } }).catch(() => {});
      }

      await recordAuditLog({
        userId: req.user?.id || 'admin',
        action: updated.isActive ? 'USER_UNBLOCKED' : 'USER_BLOCKED',
        entityType: 'USER',
        entityId: userId,
        details: { email: user.email, previousStatus: user.isActive, newStatus: updated.isActive }
      }).catch(() => {});

      return res.json({
        success: true,
        message: updated.isActive ? `Access granted. Student account is now Active.` : `Access blocked. Student account is now Suspended.`,
        isActive: updated.isActive
      });
    } else {
      const user = store.users.find(u => u.id === userId);
      if (!user) return next(new AppError('User not found.', 404));
      user.isActive = !user.isActive;
      user.updatedAt = new Date().toISOString();

      // If blocked, immediately terminate all active sessions in memory store
      if (!user.isActive) {
        store.sessions = store.sessions.filter(s => s.userId !== userId);
      }

      await recordAuditLog({
        userId: req.user?.id || 'admin',
        action: user.isActive ? 'USER_UNBLOCKED' : 'USER_BLOCKED',
        entityType: 'USER',
        entityId: userId,
        details: { email: user.email, previousStatus: !user.isActive, newStatus: user.isActive }
      }).catch(() => {});

      return res.json({
        success: true,
        message: user.isActive ? `Access granted. Student account is now Active.` : `Access blocked. Student account is now Suspended.`,
        isActive: user.isActive
      });
    }
  } catch (error) {
    next(error);
  }
}

export async function getAdminEnquiries(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const enquiries = await prisma.contactEnquiry.findMany({
        orderBy: { createdAt: 'desc' }
      });
      return res.json({ success: true, enquiries });
    } else {
      return res.json({ success: true, enquiries: store.enquiries });
    }
  } catch (error) {
    next(error);
  }
}

export async function updateEnquiryStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { enquiryId } = req.params;
    const { status, adminNotes, followUpAt, priority } = req.body;

    if (isDatabaseConnected) {
      const enquiry = await prisma.contactEnquiry.update({
        where: { id: enquiryId },
        data: {
          status,
          adminNotes: adminNotes !== undefined ? adminNotes : undefined,
          followUpAt: followUpAt !== undefined ? (followUpAt ? new Date(followUpAt) : null) : undefined,
          priority: priority !== undefined && ['LOW', 'NORMAL', 'HIGH'].includes(priority) ? priority : undefined
        }
      });
      return res.json({ success: true, enquiry });
    } else {
      const enquiry = store.enquiries.find(e => e.id === enquiryId);
      if (!enquiry) return next(new AppError('Enquiry not found.', 404));

      enquiry.status = status;
      if (adminNotes !== undefined) enquiry.adminNotes = adminNotes;
      if (followUpAt !== undefined) enquiry.followUpAt = followUpAt ? new Date(followUpAt).toISOString() : null;
      if (priority !== undefined) enquiry.priority = ['LOW', 'NORMAL', 'HIGH'].includes(priority) ? priority : 'NORMAL';
      enquiry.updatedAt = new Date().toISOString();

      return res.json({ success: true, enquiry });
    }
  } catch (error) {
    next(error);
  }
}

export async function getAuditLogs(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const logs = await prisma.auditLog.findMany({
        take: 100,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { email: true, firstName: true, lastName: true } } }
      });
      return res.json({ success: true, logs });
    } else {
      return res.json({ success: true, logs: store.auditLogs });
    }
  } catch (error) {
    next(error);
  }
}

export async function getSystemLogs(req: Request, res: Response, next: NextFunction) {
  try {
    if (!isDatabaseConnected) return res.json({ success: true, logs: [] });
    const logs = await prisma.systemLog.findMany({
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { email: true, firstName: true, lastName: true } } }
    });
    return res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
}

export async function getIpAccessLogs(req: Request, res: Response, next: NextFunction) {
  try {
    if (!isDatabaseConnected) return res.json({ success: true, logs: [] });
    const logs = await prisma.ipAccessLog.findMany({
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { email: true, firstName: true, lastName: true } } }
    });
    return res.json({ success: true, logs });
  } catch (error) {
    next(error);
  }
}

export async function getPlatformSettings(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const settings = await prisma.siteSetting.findMany({ where: { key: { not: { startsWith: 'google_drive_' } } } });
      return res.json({ success: true, settings });
    } else {
      const settings = store.siteSettings.filter(setting => !setting.key.startsWith('google_drive_'));
      return res.json({ success: true, settings });
    }
  } catch (error) {
    next(error);
  }
}

export async function updatePlatformSetting(req: Request, res: Response, next: NextFunction) {
  try {
    const { key } = req.params;
    const { value, description } = req.body;

    if (key.startsWith('google_drive_')) {
      return next(new AppError('Google Drive connection settings are managed through the Drive setup endpoints.', 400));
    }

    if (isDatabaseConnected) {
      const setting = await prisma.siteSetting.upsert({
        where: { key },
        update: { value, description },
        create: { key, value, description }
      });
      return res.json({ success: true, setting });
    } else {
      let setting = store.siteSettings.find(s => s.key === key);
      if (setting) {
        setting.value = value;
        if (description) setting.description = description;
        setting.updatedAt = new Date().toISOString();
      } else {
        setting = { id: `set-${Date.now()}`, key, value, description, updatedAt: new Date().toISOString() };
        store.siteSettings.push(setting);
      }
      return res.json({ success: true, setting });
    }
  } catch (error) {
    next(error);
  }
}

export async function getAdminBatches(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const batches = await prisma.teacherBatch.findMany({
        orderBy: { startDate: 'desc' },
        include: {
          _count: { select: { memberships: { where: { status: 'ACTIVE' } } } },
          teachers: { include: { teacher: { include: { user: { select: { firstName: true, lastName: true, email: true } } } } } }
        }
      });
      return res.json({ success: true, batches: batches.map(({ _count, teachers, ...batch }) => ({
        ...batch,
        enrolledCount: _count.memberships,
        assignedTeachers: teachers.map(({ teacher }) => ({ id: teacher.id, name: `${teacher.user.firstName} ${teacher.user.lastName}`, email: teacher.user.email }))
      })) });
    }
    const batches = store.batches.map(b => {
      const assignedTeachers = store.teacherBatchAssignments
        .filter(t => t.batchId === b.id)
        .map(tba => {
          const tp = store.teacherProfiles.find(p => p.id === tba.teacherId);
          const u = tp ? store.users.find(usr => usr.id === tp.userId) : null;
          return u ? { id: tp?.id, name: `${u.firstName} ${u.lastName}`, email: u.email } : null;
        })
        .filter(Boolean);

      const enrolledCount = store.batchMemberships.filter(m => m.batchId === b.id && (!m.status || m.status === 'ACTIVE')).length;
      return { ...b, assignedTeachers, enrolledCount };
    });

    return res.json({ success: true, batches });
  } catch (error) {
    next(error);
  }
}

export async function createAdminBatch(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, level, description, startDate, endDate, maxStudents, teacherProfileId } = req.body;
    if (typeof name !== 'string' || !name.trim() || !Object.values(GermanLevel).includes(level)) return next(new AppError('Batch name and level are required.', 400));
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) return next(new AppError('Choose valid start and end dates.', 400));
    if (!Number.isInteger(Number(maxStudents)) || Number(maxStudents) < 1 || Number(maxStudents) > 200) return next(new AppError('Maximum students must be between 1 and 200.', 400));
    if (teacherProfileId) {
      const teacherExists = isDatabaseConnected
        ? await prisma.teacherProfile.findUnique({ where: { id: teacherProfileId }, select: { id: true } })
        : store.teacherProfiles.find(profile => profile.id === teacherProfileId);
      if (!teacherExists) return next(new AppError('Selected teacher does not exist.', 400));
    }
    if (isDatabaseConnected) {
      const batchName = name.trim();
      const batchLevel = level;
      const batch = await prisma.teacherBatch.create({
        data: {
          name: batchName,
          level: batchLevel,
          description: typeof description === 'string' && description.trim() ? description.trim() : 'Interaktiver Deutschkurs mit muttersprachlichen Dozenten.',
          startDate: start,
          endDate: end,
          maxStudents: Math.max(1, Math.min(200, Number(maxStudents) || 15)),
          isActive: true,
          ...(teacherProfileId ? {
            teachers: {
              create: {
                teacherId: teacherProfileId,
                isPrimary: true
              }
            }
          } : {})
        }
      });
      return res.status(201).json({ success: true, batch });
    }

    const newBatch = {
      id: `batch-${Date.now()}`,
      name: name || 'Neue DeutschWelt Kohorte',
      level: level || GermanLevel.A1,
      description: description || 'Interaktiver Deutschkurs mit muttersprachlichen Dozenten.',
      startDate: startDate || new Date().toISOString(),
      endDate: endDate || new Date(Date.now() + 60 * 86400000).toISOString(),
      maxStudents: Number(maxStudents) || 15,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    store.batches.push(newBatch);

    if (teacherProfileId) {
      store.teacherBatchAssignments.push({
        id: `tba-${Date.now()}`,
        batchId: newBatch.id,
        teacherId: teacherProfileId,
        isPrimary: true,
        assignedAt: new Date().toISOString()
      });
    }

    return res.json({ success: true, batch: newBatch });
  } catch (error) {
    next(error);
  }
}

export async function getAdminPayments(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const [payments, feePlans] = await Promise.all([
        prisma.paymentOrder.findMany({
          take: 100,
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { firstName: true, lastName: true, email: true } },
            course: { select: { title: true, level: true } }
          }
        }),
        prisma.course.findMany({ where: { pricePaise: { gt: 0 } }, select: { id: true, title: true, level: true, pricePaise: true, status: true } })
      ]);
      const captured = payments.filter((payment: any) => payment.status === 'PAID');
      const totalVolume = captured.reduce((sum: number, payment: any) => sum + payment.amountPaise, 0);
      const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
      const monthlyVolume = captured.filter((payment: any) => payment.createdAt >= monthStart).reduce((sum: number, payment: any) => sum + payment.amountPaise, 0);
      return res.json({ success: true, payments, feePlans, totalVolume, monthlyVolume, currency: 'INR' });
    }
    return res.json({
      success: true,
      payments: store.payments || [],
      feePlans: store.feePlans || [],
      totalVolume: 0,
      monthlyVolume: 0
    });
  } catch (error) {
    next(error);
  }
}

export async function createAdminFeePlan(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : '';
      const pricePaise = Math.round(Number(req.body?.pricePaise) || 0);
      if (!courseId || pricePaise < 0 || pricePaise > 100000000) return next(new AppError('Choose a course and enter a valid price in paise.', 400));
      const course = await prisma.course.update({ where: { id: courseId }, data: { pricePaise } });
      return res.json({ success: true, feePlan: { id: course.id, name: course.title, pricePaise: course.pricePaise, currency: 'INR' } });
    }
    const { name, price, currency, billingCycle, features } = req.body;
    const newPlan = {
      id: `fee-${Date.now()}`,
      name,
      price: Number(price) || 299,
      currency: currency || 'EUR',
      billingCycle: billingCycle || 'MONTHLY',
      features: Array.isArray(features) ? features : ['Alle GER-Module', 'Live-Klassen', 'Zertifikat'],
      isActive: true
    };
    store.feePlans.push(newPlan);
    return res.json({ success: true, feePlan: newPlan });
  } catch (error) {
    next(error);
  }
}

export async function getAdminAttendance(req: Request, res: Response, next: NextFunction) {
  try {
    if (isDatabaseConnected) {
      const sessions = await prisma.liveClass.findMany({
        take: 100,
        orderBy: { startsAt: 'desc' },
        include: { batch: { select: { id: true, name: true, _count: { select: { memberships: { where: { status: 'ACTIVE' } } } } } }, attendance: true }
      });
      const attendance = sessions.map((session: any) => {
        const presentCount = session.attendance.filter((record: any) => ['PRESENT', 'LATE'].includes(record.status)).length;
        const totalEnrolled = session.batch._count.memberships;
        return { id: session.id, title: session.title, date: session.startsAt, batchName: session.batch.name, totalEnrolled, presentCount, attendanceRate: totalEnrolled ? Math.round(presentCount / totalEnrolled * 100) : 0 };
      });
      const records = attendance.reduce((sum: number, item: any) => sum + item.totalEnrolled, 0);
      const present = attendance.reduce((sum: number, item: any) => sum + item.presentCount, 0);
      return res.json({ success: true, attendance, overallRate: records ? Math.round(present / records * 100) : 0 });
    }
    return res.json({
      success: true,
      attendance: store.attendance || [],
      overallRate: 0
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminAnnouncements(req: Request, res: Response, next: NextFunction) {
  try {
    const announcements = store.batchAnnouncements.map(a => ({
      ...a,
      batch: store.batches.find(b => b.id === a.batchId)
    }));
    return res.json({ success: true, announcements });
  } catch (error) {
    next(error);
  }
}

export async function createAdminAnnouncement(req: Request, res: Response, next: NextFunction) {
  try {
    const { title, message, batchId, priority } = req.body;
    const newAnnouncement = {
      id: `ann-${Date.now()}`,
      teacherId: 'admin',
      batchId: batchId || 'all',
      title,
      message,
      priority: priority || 'HIGH',
      createdAt: new Date().toISOString()
    };
    store.batchAnnouncements.unshift(newAnnouncement);
    return res.json({ success: true, announcement: newAnnouncement });
  } catch (error) {
    next(error);
  }
}
