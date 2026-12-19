import { NextFunction, Request, Response } from 'express';
import { StudentRegistrationStatus, UserRole } from '@deutschwelt/shared';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { isDatabaseConnected, prisma } from '../../services/prisma.js';
import { store } from '../../services/store.js';

const incompleteStatuses = [StudentRegistrationStatus.ONBOARDING, StudentRegistrationStatus.REJECTED];

function toRegistrationProgress(profile: any, user: any) {
  const hasDraft = Boolean(profile.learningGoal?.trim()) ||
    profile.currentLevel !== 'A1' || profile.preferredLanguage !== 'en' ||
    new Date(profile.updatedAt).getTime() - new Date(profile.createdAt).getTime() > 1000;

  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    email: user.email,
    phone: user.phone || null,
    accountCreatedAt: user.createdAt,
    lastSavedAt: profile.updatedAt,
    registrationStatus: profile.registrationStatus,
    stage: profile.registrationStatus === StudentRegistrationStatus.REJECTED
      ? 'CHANGES_REQUESTED' : hasDraft ? 'DETAILS_STARTED' : 'ACCOUNT_CREATED',
    currentLevel: profile.currentLevel,
    learningGoal: profile.learningGoal || null,
    preferredLanguage: profile.preferredLanguage,
    reviewNote: profile.registrationStatus === StudentRegistrationStatus.REJECTED
      ? profile.registrationReviewNote || null : null
  };
}

export async function getRegistrationProgress(_req: Request, res: Response, next: NextFunction) {
  try {
    if (env.isProd && !isDatabaseConnected) throw new AppError('Registration progress is unavailable.', 503);

    if (isDatabaseConnected) {
      const profiles = await prisma.studentProfile.findMany({
        where: {
          registrationStatus: { in: incompleteStatuses },
          user: { role: UserRole.STUDENT }
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, createdAt: true } }
        },
        orderBy: { updatedAt: 'desc' }
      });
      return res.json({ success: true, students: profiles.map(profile => toRegistrationProgress(profile, profile.user)) });
    }

    const students = store.studentProfiles
      .filter(profile => incompleteStatuses.includes(profile.registrationStatus))
      .flatMap(profile => {
        const user = store.users.find(item => item.id === profile.userId && item.role === UserRole.STUDENT);
        return user ? [toRegistrationProgress(profile, user)] : [];
      })
      .sort((a, b) => new Date(b.lastSavedAt).getTime() - new Date(a.lastSavedAt).getTime());
    return res.json({ success: true, students });
  } catch (error) { next(error); }
}
