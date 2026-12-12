import { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import { GermanLevel, SubmissionStatus, UserRole } from '@deutschwelt/shared';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { AppError } from '../../middleware/errorHandler.js';
import { discardTemporaryUpload } from '../../services/uploadStorage.js';
import { loadSpeakingAudio, persistSpeakingAudio, speakingAudioUrl } from '../../services/speakingAudioStorage.js';
import { isUserAuthorizedForSpeakingAttempt } from '../../services/speakingAccess.js';
import { trashDriveFile } from '../../services/googleDrive.js';
import fs from 'node:fs/promises';
import { env } from '../../config/env.js';
import { generateGeminiText } from '../../services/gemini.js';

export async function getSpeakingPrompts(req: Request, res: Response, next: NextFunction) {
  try {
    const { level } = req.query;

    if (isDatabaseConnected) {
      const where: any = {};
      if (level && Object.values(GermanLevel).includes(level as GermanLevel)) {
        where.level = level;
      }

      const prompts = await prisma.speakingPrompt.findMany({
        where,
        orderBy: { createdAt: 'desc' }
      });

      return res.json({ success: true, prompts });
    } else {
      let prompts = [...store.speakingPrompts];
      if (level && Object.values(GermanLevel).includes(level as GermanLevel)) {
        prompts = prompts.filter(p => p.level === level);
      }
      return res.json({ success: true, prompts });
    }
  } catch (error) {
    next(error);
  }
}

export async function getSpeakingPromptById(req: Request, res: Response, next: NextFunction) {
  try {
    const { promptId } = req.params;

    if (isDatabaseConnected) {
      const prompt = await prisma.speakingPrompt.findUnique({
        where: { id: promptId }
      });
      if (!prompt) {
        return next(new AppError('Speaking prompt not found.', 404));
      }
      return res.json({ success: true, prompt });
    } else {
      const prompt = store.speakingPrompts.find(p => p.id === promptId);
      if (!prompt) {
        return next(new AppError('Speaking prompt not found.', 404));
      }
      return res.json({ success: true, prompt });
    }
  } catch (error) {
    next(error);
  }
}

export async function submitSpeakingAttempt(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }

    const { promptId } = req.params;
    const { transcriptText, durationSeconds } = req.body;
    const file = req.file;

    if (!file && !transcriptText) {
      return next(new AppError('Please provide either an audio recording or text response.', 400));
    }

    if (file && file.size === 0) {
      await discardTemporaryUpload(file);
      return next(new AppError('Recorded audio was empty. Please record again.', 400));
    }

    const prompt = isDatabaseConnected
      ? await prisma.speakingPrompt.findUnique({ where: { id: promptId } })
      : store.speakingPrompts.find(item => item.id === promptId);
    if (!prompt) {
      await discardTemporaryUpload(file);
      return next(new AppError('Speaking prompt not found.', 404));
    }

    const storedUpload = file ? await persistSpeakingAudio(file) : null;
    const audioUrl = storedUpload?.fileUrl || null;
    const parsedDuration = durationSeconds !== undefined && durationSeconds !== '' ? parseInt(String(durationSeconds), 10) : null;
    const safeDuration = parsedDuration !== null && Number.isFinite(parsedDuration) && parsedDuration >= 0 ? parsedDuration : null;

    if (isDatabaseConnected) {
      let attempt;
      try {
        attempt = await prisma.speakingAttempt.create({
          data: {
            userId: req.user.id,
            promptId,
            audioUrl,
            durationSeconds: safeDuration,
            transcriptText: transcriptText || null,
            status: SubmissionStatus.SUBMITTED
          }
        });
      } catch (error) {
        if (storedUpload?.driveFileId) await trashDriveFile(storedUpload.driveFileId).catch(() => undefined);
        throw error;
      }

      // Notify assigned batch teachers so new audio submissions are surfaced immediately.
      try {
        const memberships = await prisma.batchMembership.findMany({
          where: { userId: req.user.id, status: 'ACTIVE' },
          include: {
            batch: {
              include: {
                teachers: { include: { teacher: { select: { userId: true } } } }
              }
            }
          }
        });
        const teacherUserIds: string[] = Array.from(new Set<string>(
          memberships.flatMap((m: any) => (m.batch?.teachers || []).map((t: any) => t.teacher?.userId).filter((id: unknown): id is string => typeof id === 'string'))
        ));
        if (teacherUserIds.length > 0) {
          await prisma.notification.createMany({
            data: teacherUserIds.map((teacherUserId: string) => ({
              userId: teacherUserId,
              title: 'Neue Sprechübung eingereicht / New speaking submission',
              message: `${req.user!.firstName} ${req.user!.lastName} submitted audio for "${prompt.title}".`,
              type: 'ASSIGNMENT',
              linkUrl: '/teacher/submissions?tab=speaking'
            }))
          });
        }
      } catch {
        // Notification failure must not block speaking submission.
      }

      return res.status(201).json({
        success: true,
        message: 'Speaking attempt submitted successfully for teacher review!',
        attempt
      });
    } else {
      const attempt = {
        id: `speaking-attempt-${Date.now()}`,
        userId: req.user.id,
        promptId,
        audioUrl,
        durationSeconds: safeDuration,
        transcriptText: transcriptText || null,
        status: SubmissionStatus.SUBMITTED,
        submittedAt: new Date().toISOString()
      };
      store.speakingAttempts.push(attempt);

      return res.status(201).json({
        success: true,
        message: 'Speaking attempt submitted successfully for teacher review!',
        attempt
      });
    }
  } catch (error) {
    next(error);
  }
}

export async function getUserSpeakingAttempts(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }

    if (isDatabaseConnected) {
      const attempts = await prisma.speakingAttempt.findMany({
        where: { userId: req.user.id },
        include: { prompt: true },
        orderBy: { submittedAt: 'desc' }
      });
      return res.json({ success: true, attempts });
    } else {
      const attempts = store.speakingAttempts.filter(a => a.userId === req.user?.id).map(a => ({
        ...a,
        prompt: store.speakingPrompts.find(p => p.id === a.promptId)
      }));
      return res.json({ success: true, attempts });
    }
  } catch (error) {
    next(error);
  }
}

/**
 * AI Speech Pronunciation & Fluency Evaluation
 */
export async function analyzeSpeakingAudio(req: Request, res: Response, next: NextFunction) {
  try {
    const { promptId, durationSeconds, transcriptText } = req.body;
    const file = req.file;

    // Analysis does not retain the recording; remove the temporary multipart file.
    if (file?.path) await fs.unlink(file.path).catch(() => undefined);

    if (!req.user) return next(new AppError('Unauthorized', 401));
    if (!env.GEMINI_API_KEY) return next(new AppError('AI speaking feedback is not configured yet. You can still submit your response to your teacher.', 503, 'AI_NOT_CONFIGURED'));
    const transcript = typeof transcriptText === 'string' ? transcriptText.trim().slice(0, 1200) : '';
    if (!transcript) return next(new AppError('Enter the words you spoke so the tutor can give accurate transcript feedback. Audio alone is not scored.', 400));
    const prompt = isDatabaseConnected
      ? await prisma.speakingPrompt.findUnique({ where: { id: promptId } })
      : store.speakingPrompts.find(item => item.id === promptId);
    const targetText = prompt?.sampleAnswerDe || prompt?.scenario || '';
    if (!targetText) return next(new AppError('Speaking prompt not found.', 404));
    const raw = await generateGeminiText([{ role: 'user', text: `Target phrase: ${targetText}\nLearner transcript: ${transcript}` }], 'You are a patient German tutor. You cannot hear audio. Do not claim to score pronunciation, accent or fluency. Return JSON only with overallScore integer 0-100 for transcript match and language accuracy, correctedTranscript string, strengths array of short strings, practiceTips array of short strings, nextPhrase string.', true);
    let feedback: any;
    try { feedback = JSON.parse(raw); } catch { throw new Error('AI feedback could not be formatted. Please try again.'); }
    const overallScore = Number(feedback.overallScore);

    return res.json({
      success: true,
      analysis: {
        overallScore: Number.isFinite(overallScore) ? Math.max(0, Math.min(100, Math.round(overallScore))) : null,
        targetPhrase: targetText,
        detectedSpeech: transcript,
        correctedTranscript: String(feedback.correctedTranscript || transcript).slice(0, 1200),
        strengths: Array.isArray(feedback.strengths) ? feedback.strengths.slice(0, 4) : [],
        practiceTips: Array.isArray(feedback.practiceTips) ? feedback.practiceTips.slice(0, 4) : [],
        nextPhrase: String(feedback.nextPhrase || '').slice(0, 300),
        evaluationType: 'Transcript feedback only; acoustic pronunciation was not measured.',
        audioUrl: null,
        durationSeconds: durationSeconds ? Math.max(0, parseInt(durationSeconds, 10)) : null,
        evaluatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function streamSpeakingAudio(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) return next(new AppError('Authentication required.', 401));
    const { audioId } = req.params;
    if (!audioId || audioId.length > 200 || /[^a-zA-Z0-9_-]/.test(audioId)) {
      return next(new AppError('Audio file not found.', 404));
    }

    const url = speakingAudioUrl(audioId);
    const attempt = isDatabaseConnected
      ? await prisma.speakingAttempt.findFirst({ where: { audioUrl: url }, include: { prompt: { select: { level: true } } } })
      : store.speakingAttempts.find(item => item.audioUrl === url);

    if (!attempt) {
      return next(new AppError('Audio file not found.', 404));
    }

    const allowed = req.user.role === UserRole.ADMIN || await isUserAuthorizedForSpeakingAttempt(req.user, attempt);
    if (!allowed) {
      return next(new AppError('You do not have permission to play this audio.', 403));
    }

    const stored = await loadSpeakingAudio(audioId);
    if (!stored) {
      return next(new AppError('Audio file is unavailable.', 404));
    }

    const total = stored.data.length;
    const filename = path.basename(stored.fileName || `speaking-${attempt.id}.webm`).replace(/[\r\n"\\]/g, '_');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', stored.mimeType || 'audio/webm');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(filename)}`);

    const rangeHeader = req.headers.range;
    if (rangeHeader && typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = startStr ? parseInt(startStr, 10) : 0;
      const end = endStr ? Math.min(parseInt(endStr, 10), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && end < total) {
        const chunk = stored.data.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(chunk.length));
        return res.end(chunk);
      }
    }

    res.status(200);
    res.setHeader('Content-Length', String(total));
    return res.end(stored.data);
  } catch (error) {
    next(error);
  }
}
