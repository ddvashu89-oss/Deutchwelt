import { NextFunction, Request, Response } from 'express';
import { StudentRegistrationStatus, studentOnboardingSchema } from '@deutschwelt/shared';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { AppError } from '../../middleware/errorHandler.js';

function currentProfile(userId: string) {
  return store.studentProfiles.find(profile => profile.userId === userId);
}

export async function getRegistrationState(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    if (isDatabaseConnected) {
      const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
      return res.json({ success: true, isEmailVerified: req.user.isEmailVerified, phone: req.user.phone || '', profile });
    }
    return res.json({ success: true, isEmailVerified: req.user.isEmailVerified, phone: req.user.phone || '', profile: currentProfile(req.user.id) || null });
  } catch (error) { next(error); }
}

export async function updateRegistrationOnboarding(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    const { phone, currentLevel, learningGoal, preferredLanguage } = req.body;
    if (isDatabaseConnected) {
      const existing = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
      if (!existing) return next(new AppError('Student registration profile was not found.', 404));
      if (existing.registrationStatus !== StudentRegistrationStatus.ONBOARDING && existing.registrationStatus !== StudentRegistrationStatus.REJECTED) {
        return next(new AppError('This registration can no longer be edited.', 409));
      }
      const profile = await prisma.studentProfile.update({
        where: { userId: req.user.id },
        data: { currentLevel, learningGoal, preferredLanguage }
      });
      if (phone !== undefined) await prisma.user.update({ where: { id: req.user.id }, data: { phone: phone || null } });
      return res.json({ success: true, profile });
    }

    const profile = currentProfile(req.user.id);
    const user = store.users.find(item => item.id === req.user!.id);
    if (!profile || !user) return next(new AppError('Student registration profile was not found.', 404));
    if (profile.registrationStatus !== StudentRegistrationStatus.ONBOARDING && profile.registrationStatus !== StudentRegistrationStatus.REJECTED) {
      return next(new AppError('This registration can no longer be edited.', 409));
    }
    Object.assign(profile, { currentLevel, learningGoal, preferredLanguage, updatedAt: new Date().toISOString() });
    if (phone !== undefined) user.phone = phone || null;
    return res.json({ success: true, profile });
  } catch (error) { next(error); }
}

export async function requestRegistrationApproval(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    const now = new Date();
    const suppliedDetails = Object.keys(req.body || {}).length > 0;
    const parsed = suppliedDetails ? studentOnboardingSchema.safeParse(req.body) : null;
    if (parsed && !parsed.success) return next(new AppError('Complete your registration details before submitting for approval.', 400, 'ONBOARDING_INCOMPLETE'));
    const details = parsed?.success ? parsed.data : null;

    if (isDatabaseConnected) {
      const profile = await prisma.studentProfile.findUnique({ where: { userId: req.user.id } });
      if (!profile) return next(new AppError('Student registration profile was not found.', 404));
      if (profile.registrationStatus === StudentRegistrationStatus.PENDING_APPROVAL) {
        return res.json({ success: true, profile, alreadyPending: true });
      }
      if (profile.registrationStatus === StudentRegistrationStatus.APPROVED) {
        return next(new AppError('This student registration has already been approved.', 409));
      }
      const goal = (details?.learningGoal ?? profile.learningGoal)?.trim() || '';
      if (goal.length < 3) return next(new AppError('Complete your learning goal before submitting for approval.', 400, 'ONBOARDING_INCOMPLETE'));
      const updated = await prisma.$transaction(async (transaction: any) => {
        if (details?.phone !== undefined) await transaction.user.update({ where: { id: req.user!.id }, data: { phone: details.phone || null } });
        return transaction.studentProfile.update({
          where: { userId: req.user!.id },
          data: {
            ...(details ? { currentLevel: details.currentLevel, learningGoal: details.learningGoal, preferredLanguage: details.preferredLanguage } : {}),
            registrationStatus: StudentRegistrationStatus.PENDING_APPROVAL,
            registrationRequestedAt: now,
            registrationReviewedAt: null,
            registrationReviewedById: null,
            registrationReviewNote: null
          }
        });
      });
      return res.json({ success: true, profile: updated, message: 'Your registration is with the academy admin for review.' });
    }

    const profile = currentProfile(req.user.id);
    if (!profile) return next(new AppError('Student registration profile was not found.', 404));
    if (profile.registrationStatus === StudentRegistrationStatus.PENDING_APPROVAL) return res.json({ success: true, profile, alreadyPending: true });
    if (profile.registrationStatus === StudentRegistrationStatus.APPROVED) return next(new AppError('This student registration has already been approved.', 409));
    const goal = (details?.learningGoal ?? profile.learningGoal)?.trim() || '';
    if (goal.length < 3) return next(new AppError('Complete your learning goal before submitting for approval.', 400, 'ONBOARDING_INCOMPLETE'));
    if (details) {
      Object.assign(profile, { currentLevel: details.currentLevel, learningGoal: details.learningGoal, preferredLanguage: details.preferredLanguage });
      if (details.phone !== undefined) {
        const user = store.users.find(item => item.id === req.user!.id);
        if (user) user.phone = details.phone || null;
      }
    }
    Object.assign(profile, {
      registrationStatus: StudentRegistrationStatus.PENDING_APPROVAL,
      registrationRequestedAt: now.toISOString(),
      registrationReviewedAt: null,
      registrationReviewedById: null,
      registrationReviewNote: null,
      updatedAt: now.toISOString()
    });
    return res.json({ success: true, profile, message: 'Your registration is with the academy admin for review.' });
  } catch (error) { next(error); }
}
