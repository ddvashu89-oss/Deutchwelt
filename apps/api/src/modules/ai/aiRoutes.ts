import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { AppError } from '../../middleware/errorHandler.js';
import { env } from '../../config/env.js';
import { generateGeminiText } from '../../services/gemini.js';
import { helpGuide, normalizeTurns, tutorGuide } from './assistantGuide.js';

const router = Router();

router.get('/status', requireAuth, (_req, res) => {
  res.json({ success: true, configured: Boolean(env.GEMINI_API_KEY) });
});

router.post('/chat', requireAuth, authRateLimiter, async (req, res, next) => {
  try {
    const messages = normalizeTurns(req.body?.messages, 12);

    if (!messages.length || messages[messages.length - 1].role !== 'user') {
      return next(new AppError('Send a German question or sentence to start practicing.', 400));
    }

    const guide = () => res.json({ success: true, reply: tutorGuide(messages[messages.length - 1].text), mode: 'guide' });
    if (!env.GEMINI_API_KEY) return guide();
    try {
      const reply = await generateGeminiText(messages, [
      'You are DeutschWelt, a patient German language tutor for learners from CEFR A1 to B2.',
      'Answer primarily in simple German at the learner level, then give a concise English or Hindi explanation when useful.',
      'Correct the learner gently: show the corrected German sentence and explain one key grammar or vocabulary point.',
      'Ask one short follow-up question to keep conversation practice going. Keep replies under 130 words.',
      'Do not claim to be a certified human teacher and do not invent learner grades or progress.'
      ].join(' '));
      return res.json({ success: true, reply, mode: 'ai' });
    } catch (error) {
      console.warn('[AI tutor] Switching to guided practice:', error instanceof Error ? error.message : 'provider error');
      return guide();
    }
  } catch (error) {
    next(error);
  }
});

router.post('/help-chat', requireAuth, authRateLimiter, async (req, res, next) => {
  try {
    const role = req.user?.role;
    if (!role || !['STUDENT', 'TEACHER'].includes(role)) return next(new AppError('The help assistant is available to student and teacher accounts.', 403));
    const messages = normalizeTurns(req.body?.messages, 10);
    if (!messages.length || messages[messages.length - 1].role !== 'user') {
      return next(new AppError('Type your question to get help.', 400));
    }

    const guide = () => res.json({ success: true, reply: helpGuide(messages[messages.length - 1].text, role === 'TEACHER' ? 'TEACHER' : 'STUDENT'), mode: 'guide' });
    if (!env.GEMINI_API_KEY) return guide();
    const roleGuide = role === 'TEACHER'
      ? 'Teacher sidebar pages: My batches (/teacher/batches) shows assigned cohorts and has Add Student; Create assignment (/teacher/assignments/new) opens a writing-assignment form with title, target level, deadline, points, overview, instructions, and rubric; Submissions (/teacher/submissions) shows submitted work; Class schedule (/teacher/schedule), Learning materials (/teacher/materials), Community Q&A (/teacher/community), and Exams (/teacher/exams) are separate pages. The assignment form does not have a batch picker. To create an assignment, use Create assignment directly from the sidebar, complete the form, and submit it.'
      : 'Student sidebar pages: My courses (/student/courses), Learning materials (/student/materials), Assignments (/student/assignments), Vocabulary trainer (/student/vocabulary), Live schedule (/student/schedule), Progress report (/student/progress), Placement & plan (/student/placement-test), AI tutor (/student/ai-tutor), Community Q&A (/student/community), Speaking lab (/student/speaking), and Exams (/student/exams).';
    try {
      const reply = await generateGeminiText(messages, [
      'You are the DeutschWelt platform help assistant. Help users get unstuck with practical, short, step-by-step guidance.',
      roleGuide,
      'Explain how to use platform features, but do not claim you can inspect an account, change data, approve registrations, make payments, or fix a server issue yourself.',
      'For account access, enrollment, payment, missing content, or technical failures that need staff action, direct the user to /contact and suggest what non-sensitive details to include.',
      'Never ask for passwords, verification links, session tokens, payment card details, or other secrets. Give navigation steps only for the pages and controls listed above. Do not invent tabs, batch pickers, publish buttons, or settings; when unsure, say so and point to the FAQ or contact page.',
      'Reply in the language the user used. Keep each answer under 120 words.'
      ].join(' '));
      return res.json({ success: true, reply, mode: 'ai' });
    } catch (error) {
      console.warn('[Help assistant] Switching to guided help:', error instanceof Error ? error.message : 'provider error');
      return guide();
    }
  } catch (error) { next(error); }
});

router.post('/speaking-feedback', requireAuth, authRateLimiter, async (req, res, next) => {
  try {
    if (!env.GEMINI_API_KEY) return next(new AppError('AI pronunciation feedback is not configured yet.', 503, 'AI_NOT_CONFIGURED'));
    const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript.trim().slice(0, 1200) : '';
    const target = typeof req.body?.target === 'string' ? req.body.target.trim().slice(0, 500) : '';
    if (!transcript || !target) return next(new AppError('Include your spoken transcript and the target phrase.', 400));

    const raw = await generateGeminiText([{ role: 'user', text: `Target phrase: ${target}\nLearner transcript: ${transcript}` }], [
      'Assess German speaking practice from a target phrase and speech-to-text transcript.',
      'You cannot hear the audio; do not claim to measure actual pronunciation or accent acoustically.',
      'Return JSON only with keys: overallScore (0-100 integer for transcript match and language accuracy),',
      'correctedTranscript (string), strengths (array of short strings), practiceTips (array of short strings),',
      'nextPhrase (string). Be kind and keep feedback suitable for A1-B2 students.'
    ].join(' '), true);

    let feedback: any;
    try { feedback = JSON.parse(raw); } catch { throw new Error('The AI feedback could not be formatted. Please try again.'); }
    const overallScore = Number(feedback.overallScore);
    return res.json({
      success: true,
      analysis: {
        overallScore: Number.isFinite(overallScore) ? Math.max(0, Math.min(100, Math.round(overallScore))) : null,
        targetPhrase: target,
        detectedSpeech: transcript,
        correctedTranscript: String(feedback.correctedTranscript || transcript).slice(0, 1200),
        strengths: Array.isArray(feedback.strengths) ? feedback.strengths.slice(0, 4) : [],
        practiceTips: Array.isArray(feedback.practiceTips) ? feedback.practiceTips.slice(0, 4) : [],
        nextPhrase: String(feedback.nextPhrase || '').slice(0, 300),
        evaluationType: 'transcript-based; acoustic pronunciation was not measured',
        evaluatedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
