import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import path from 'path';

import { env, productionConfigProblems } from './config/env.js';
import { authenticate } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { sanitizeInputs } from './middleware/sanitize.js';
import { isDatabaseConnected } from './services/prisma.js';
import { requestLoggingMiddleware } from './services/systemLogging.js';

import authRoutes from './modules/auth/authRoutes.js';
import courseRoutes from './modules/courses/courseRoutes.js';
import lessonRoutes from './modules/lessons/lessonRoutes.js';
import exerciseRoutes from './modules/exercises/exerciseRoutes.js';
import vocabularyRoutes from './modules/vocabulary/vocabularyRoutes.js';
import speakingRoutes from './modules/speaking/speakingRoutes.js';
import assignmentRoutes from './modules/assignments/assignmentRoutes.js';
import studentRoutes from './modules/student/studentRoutes.js';
import teacherRoutes from './modules/teacher/teacherRoutes.js';
import adminRoutes from './modules/admin/adminRoutes.js';
import enquiryRoutes from './modules/enquiries/enquiryRoutes.js';
import systemRoutes from './modules/system/systemRoutes.js';
import fileRoutes from './modules/files/fileRoutes.js';
import { googleDriveOAuthCallback } from './modules/admin/driveController.js';
import aiRoutes from './modules/ai/aiRoutes.js';
import communityRoutes from './modules/community/communityRoutes.js';
import paymentRoutes from './modules/payments/paymentRoutes.js';
import examRoutes from './modules/exams/examRoutes.js';
import { studentClassRoutes, teacherClassRoutes } from './modules/classes/classRoutes.js';
import teacherApplicationRoutes from './modules/teacherApplications/teacherApplicationRoutes.js';

const app = express();

app.set('trust proxy', 1);

// Normalize URL for Vercel Serverless Function Proxying
app.use((req, res, next) => {
  // If Vercel rewrote the URL to /api or /api/index.js, restore the original request path from headers
  const matchedPath =
    (req.headers['x-matched-path'] as string) ||
    (req.headers['x-original-url'] as string) ||
    req.originalUrl ||
    req.url;

  if (req.url.includes('/index.js') || req.url === '/api' || req.url === '/api/') {
    if (matchedPath && !matchedPath.includes('/index.js') && matchedPath !== '/api' && matchedPath !== '/api/') {
      req.url = matchedPath;
    }
  }

  if (req.url && !req.url.startsWith('/api') && !req.url.startsWith('/uploads')) {
    req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }
  next();
});

// Keep the function alive long enough to report a safe, actionable deployment error.
// No application route may run with development secrets or without a production DB.
app.use((req, res, next) => {
  if (productionConfigProblems.length === 0) return next();
  return res.status(503).json({
    success: false,
    error: 'Production configuration is incomplete. Check the API environment variables.',
    code: 'PRODUCTION_CONFIG_INVALID',
    details: productionConfigProblems
  });
});

// Security Headers Hardening
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  xContentTypeOptions: true,
  xFrameOptions: { action: 'deny' },
  xXssProtection: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  hsts: env.isProd ? { maxAge: 31536000, includeSubDomains: true } : false
}));

// CORS - Strict Allowed Origins Enforcement
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (
      origin === env.FRONTEND_URL ||
      (!env.isProd && (origin.includes('localhost') || origin.includes('127.0.0.1')))
    ) {
      return callback(null, true);
    }
    // Block untrusted cross-origin requests
    return callback(new Error('Cross-origin request blocked by DeutschWelt security policy.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Parsers & Input Sanitization
app.use(cookieParser(env.COOKIE_SECRET));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(sanitizeInputs);

// Logging
if (!env.isTest) {
  app.use(morgan('dev'));
}

// Static Uploads Serving with Security Controls
app.use('/uploads', express.static(env.UPLOAD_DIR, {
  setHeaders: (res, filePath) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.svg') || lower.endsWith('.js')) {
      res.setHeader('Content-Type', 'text/plain');
    } else if (lower.endsWith('.webm') && filePath.includes(`${path.sep}audio${path.sep}`)) {
      res.setHeader('Content-Type', 'audio/webm');
    } else if (lower.endsWith('.ogg') || lower.endsWith('.opus')) {
      res.setHeader('Content-Type', 'audio/ogg');
    } else if (lower.endsWith('.m4a')) {
      res.setHeader('Content-Type', 'audio/mp4');
    } else if (lower.endsWith('.aac')) {
      res.setHeader('Content-Type', 'audio/aac');
    } else if (lower.endsWith('.wav')) {
      res.setHeader('Content-Type', 'audio/wav');
    } else if (lower.endsWith('.mp3')) {
      res.setHeader('Content-Type', 'audio/mpeg');
    }
  }
}));

// Session Authentication
app.use(authenticate);
app.use('/api', requestLoggingMiddleware);

app.use((req, res, next) => {
  const registrationStatus = req.user?.studentProfile?.registrationStatus || 'APPROVED';
  if (req.user?.role !== 'STUDENT' || registrationStatus === 'APPROVED') return next();

  const allowedWhileRegistrationPending =
    /^\/api\/v1\/auth\/(me|login|logout|verify-email|resend-verification|forgot-password|reset-password)$/.test(req.path) ||
    /^\/api\/v1\/student\/registration(?:\/.*)?$/.test(req.path) ||
    req.path === '/api/v1/ai/help-chat' ||
    req.path === '/api/v1/enquiries' ||
    ['/api/v1/health', '/api/v1/health/'].includes(req.path);

  if (allowedWhileRegistrationPending) return next();
  return res.status(403).json({
    success: false,
    error: 'Complete your student registration and wait for admin approval before accessing learning features.',
    code: 'STUDENT_APPROVAL_REQUIRED',
    registrationStatus
  });
});

// Never serve requests from the volatile demo store in a production deployment.
app.use((req, res, next) => {
  if (!env.isProd || isDatabaseConnected || ['/health', '/api/health', '/api/v1/health'].includes(req.path)) {
    return next();
  }
  return res.status(503).json({
    success: false,
    error: 'The production database is unavailable. Please try again later.',
    code: 'DATABASE_UNAVAILABLE'
  });
});

// API Rate Limiting
app.use('/api/', apiRateLimiter);

// Health and Base Root Handlers
app.get(['/', '/health', '/api', '/api/health', '/api/v1/health', '/api/index', '/api/index.js'], (req, res) => {
  const healthy = !env.isProd || isDatabaseConnected;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    service: 'DeutschWelt API',
    version: '1.0.0',
    environment: env.isSandbox ? 'sandbox' : 'production',
    sandboxMode: env.isSandbox,
    secure: true,
    database: isDatabaseConnected ? 'connected' : 'unavailable'
  });
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/courses', courseRoutes);
app.use('/api/v1/lessons', lessonRoutes);
app.use('/api/v1/exercises', exerciseRoutes);
app.use('/api/v1/vocabulary', vocabularyRoutes);
app.use('/api/v1/speaking', speakingRoutes);
app.use('/api/v1/assignments', assignmentRoutes);
app.use('/api/v1/student', studentRoutes);
app.use('/api/v1/student', studentClassRoutes);
app.use('/api/v1/teacher', teacherRoutes);
app.use('/api/v1/teacher', teacherClassRoutes);
app.get('/api/v1/admin/drive/callback', googleDriveOAuthCallback);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/files', fileRoutes);
app.use('/api/v1/enquiries', enquiryRoutes);
app.use('/api/v1/teacher-applications', teacherApplicationRoutes);
app.use('/api/v1/system', systemRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1/community', communityRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/exams', examRoutes);

// Catch-all route for unknown API endpoints
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.url}`
  });
});

// Centralized Error Handling
app.use(errorHandler);

export default app;

