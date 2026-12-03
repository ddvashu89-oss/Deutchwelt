import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';

const { mockState, mockPrisma } = vi.hoisted(() => {
  const state = {
    exams: [] as any[],
    attempts: [] as any[],
    sessions: [] as any[],
    users: [
      {
        id: 'user-teacher-1',
        email: 'teacher@deutschwelt.de',
        firstName: 'Lukas',
        lastName: 'Weber',
        role: 'TEACHER',
        isActive: true,
        isEmailVerified: true,
        studentProfile: null,
        teacherProfile: { id: 'profile-teacher-1', userId: 'user-teacher-1' }
      },
      {
        id: 'user-student-1',
        email: 'student@deutschwelt.de',
        firstName: 'Elena',
        lastName: 'Rostova',
        role: 'STUDENT',
        isActive: true,
        isEmailVerified: true,
        studentProfile: { id: 'sp-1', userId: 'user-student-1', registrationStatus: 'APPROVED', currentLevel: 'A1' },
        teacherProfile: null
      },
      {
        id: 'user-student-2',
        email: 'student2@deutschwelt.de',
        firstName: 'Max',
        lastName: 'Muster',
        role: 'STUDENT',
        isActive: true,
        isEmailVerified: true,
        studentProfile: { id: 'sp-2', userId: 'user-student-2', registrationStatus: 'APPROVED', currentLevel: 'A1' },
        teacherProfile: null
      },
      {
        id: 'user-admin-1',
        email: 'admin@deutschwelt.de',
        firstName: 'Admin',
        lastName: 'User',
        role: 'ADMIN',
        isActive: true,
        isEmailVerified: true,
        studentProfile: null,
        teacherProfile: null
      }
    ],
    batches: [{ id: 'batch-1', name: 'A1 Berlin', level: 'A1', maxStudents: 25 }],
    teacherBatchAssignments: [{ id: 'tba-1', batchId: 'batch-1', teacherId: 'profile-teacher-1' }],
    batchMemberships: [{ id: 'bm-1', batchId: 'batch-1', userId: 'user-student-1', status: 'ACTIVE' }]
  };

  const prisma = {
    session: {
      findUnique: async ({ where }: any) => {
        const s = state.sessions.find(item => item.token === where.token);
        if (!s) return null;
        const user = state.users.find(u => u.id === s.userId);
        return user ? { ...s, user } : null;
      }
    },
    teacherProfile: {
      findUnique: async ({ where }: any) => {
        const u = state.users.find(item => item.id === where.userId);
        return u?.teacherProfile || null;
      }
    },
    teacherBatchAssignment: {
      findMany: async ({ where }: any) => state.teacherBatchAssignments.filter(item => item.teacherId === where.teacherId)
    },
    batchMembership: {
      findFirst: async ({ where }: any) => state.batchMemberships.find(item => item.batchId === where.batchId && item.userId === where.userId && (!where.status || item.status === where.status)) || null,
      findMany: async ({ where }: any) => state.batchMemberships.filter(item => item.userId === where.userId && (!where.status || item.status === where.status)).map(item => ({ ...item, batch: state.batches.find(b => b.id === item.batchId) })),
      findUnique: async ({ where }: any) => state.batchMemberships.find(item => item.batchId === where.batchId_userId.batchId && item.userId === where.batchId_userId.userId) || null,
      create: async ({ data }: any) => { const bm = { id: `bm-${state.batchMemberships.length + 1}`, joinedAt: new Date(), ...data }; state.batchMemberships.push(bm); return bm; },
      update: async ({ where, data }: any) => { const bm = state.batchMemberships.find(item => item.id === where.id); if (bm) Object.assign(bm, data); return bm; }
    },
    teacherBatch: {
      findUnique: async ({ where }: any) => {
        const batch = state.batches.find(b => b.id === where.id);
        if (!batch) return null;
        return { ...batch, _count: { memberships: state.batchMemberships.filter(m => m.batchId === batch.id && m.status === 'ACTIVE').length } };
      }
    },
    user: {
      findFirst: async ({ where }: any) => state.users.find(u => u.id === where.id && (!where.role || u.role === where.role)) || null,
      findUnique: async ({ where }: any) => state.users.find(u => (where.email ? u.email === where.email : u.id === where.id)) || null
    },
    exam: {
      findMany: async ({ where }: any = {}) => {
        return state.exams
          .filter(exam => (!where?.teacherProfileId || exam.teacherProfileId === where.teacherProfileId) && (!where?.status || exam.status === where.status) && (!where?.batchId?.in || where.batchId.in.includes(exam.batchId)))
          .map(exam => ({
            ...exam,
            batch: state.batches.find(b => b.id === exam.batchId),
            attempts: state.attempts.filter(a => a.examId === exam.id),
            _count: { attempts: state.attempts.filter(a => a.examId === exam.id).length }
          }));
      },
      findUnique: async ({ where }: any) => {
        const exam = state.exams.find(item => item.id === where.id);
        return exam ? { ...exam, batch: state.batches.find(b => b.id === exam.batchId), _count: { attempts: state.attempts.filter(a => a.examId === exam.id).length } } : null;
      },
      findFirst: async ({ where }: any) => state.exams.find(item => item.id === where.id && (!where.teacherProfileId || item.teacherProfileId === where.teacherProfileId)) || null,
      create: async ({ data }: any) => {
        const exam = { id: `exam-${state.exams.length + 1}`, createdAt: new Date(), updatedAt: new Date(), ...data };
        state.exams.push(exam);
        return { ...exam, batch: state.batches.find(b => b.id === exam.batchId) };
      },
      update: async ({ where, data }: any) => {
        const exam = state.exams.find(item => item.id === where.id);
        Object.assign(exam, data, { updatedAt: new Date() });
        return exam;
      }
    },
    examAttempt: {
      findMany: async ({ where }: any) => state.attempts
        .filter(a => (!where?.examId || a.examId === where.examId) && (!where?.userId || a.userId === where.userId))
        .map(a => ({ ...a, user: state.users.find(u => u.id === a.userId) })),
      findUnique: async ({ where }: any) => {
        const a = state.attempts.find(item => item.id === where.id);
        if (!a) return null;
        const exam = state.exams.find(e => e.id === a.examId);
        return { ...a, exam: exam ? { ...exam, batch: state.batches.find(b => b.id === exam.batchId) } : null };
      },
      findFirst: async ({ where }: any) => state.attempts.find(a => a.examId === where.examId && a.userId === where.userId && (!where.status || a.status === where.status)) || null,
      create: async ({ data }: any) => {
        const attempt = {
          id: `att-${state.attempts.length + 1}`,
          status: 'IN_PROGRESS',
          startedAt: new Date(),
          submittedAt: null,
          manualScores: null,
          score: null,
          percentage: null,
          passed: null,
          teacherFeedback: null,
          ...data
        };
        state.attempts.push(attempt);
        return attempt;
      },
      update: async ({ where, data }: any) => {
        const attempt = state.attempts.find(item => item.id === where.id);
        Object.assign(attempt, data);
        return attempt;
      }
    },
    systemLog: { create: async () => ({}) },
    ipAccessLog: { create: async () => ({}) }
  };
  return { mockState: state, mockPrisma: prisma };
});

vi.mock('../services/prisma.js', () => ({
  isDatabaseConnected: true,
  prisma: mockPrisma,
  checkDatabaseConnection: async () => true
}));

import { asQuestions, gradeObjective, maxPoints, safeQuestions } from '../modules/exams/examController.js';
import * as prismaModule from '../services/prisma.js';
import { store } from '../services/store.js';
import app from '../app.js';

describe('Exam System Unit & End-to-End Tests', () => {
  beforeEach(() => {
    store.isSandboxMode = false;
    mockState.exams = [];
    mockState.attempts = [];
    mockState.sessions = [
      { id: 's-teacher', userId: 'user-teacher-1', token: 'token-teacher', expiresAt: new Date(Date.now() + 3600_000) },
      { id: 's-student', userId: 'user-student-1', token: 'token-student', expiresAt: new Date(Date.now() + 3600_000) },
      { id: 's-admin', userId: 'user-admin-1', token: 'token-admin', expiresAt: new Date(Date.now() + 3600_000) }
    ];
    expect(prismaModule.isDatabaseConnected).toBe(true);
  });

  it('validates question schema, rejects mismatched MC answer keys on publish, and strips answer keys for students', () => {
    expect(asQuestions([{ section: 'READING', type: 'MULTIPLE_CHOICE', prompt: 'Wählen Sie die Anzeige.', options: 'ABCDEFGHIJKLX'.split(''), answerKey: ['A'], points: 2 }], true)[0].options).toHaveLength(13);
    expect(() => asQuestions([{
      section: 'READING',
      type: 'MULTIPLE_CHOICE',
      prompt: 'Wann öffnet das Café?',
      options: ['8 Uhr', '9 Uhr'],
      answerKey: ['10 Uhr'],
      points: 2
    }], true)).toThrow(/must match one of the answer choices/i);

    const parsed = asQuestions([
      {
        id: 'q1',
        section: 'READING',
        type: 'MULTIPLE_CHOICE',
        prompt: 'Wann öffnet das Café?',
        options: ['8 Uhr', '9 Uhr'],
        answerKey: ['8 Uhr'],
        points: 2
      },
      {
        id: 'q2',
        section: 'LANGUAGE_USE',
        type: 'SHORT_ANSWER',
        prompt: 'Ergänzen Sie: Ich ___ aus Berlin.',
        answerKey: ['komme'],
        points: 3
      },
      {
        id: 'q3',
        section: 'WRITING',
        type: 'WRITING',
        prompt: 'Schreiben Sie eine kurze Nachricht.',
        points: 5,
        rubric: 'Inhalt 0-5'
      }
    ], true);

    expect(maxPoints(parsed)).toBe(10);
    expect(gradeObjective(parsed, { q1: ' 8   Uhr ', q2: 'KOMME' })).toBe(5);

    const safe = safeQuestions(parsed);
    expect(safe.every(q => !Object.hasOwn(q, 'answerKey') && !Object.hasOwn(q, 'rubric'))).toBe(true);
  });

  it('enforces role authorization on exam endpoints', async () => {
    const unauth = await request(app).get('/api/v1/exams');
    expect(unauth.status).toBe(401);

    const studentOnTeacher = await request(app)
      .get('/api/v1/exams/teacher')
      .set('Authorization', 'Bearer token-student');
    expect(studentOnTeacher.status).toBe(403);

    const teacherOnStudent = await request(app)
      .get('/api/v1/exams')
      .set('Authorization', 'Bearer token-teacher');
    expect(teacherOnStudent.status).toBe(403);
  });

  it('lets an admin create, edit and publish a batch exam while denying students admin access', async () => {
    const payload = {
      title: 'TELC B1 practice exam', description: 'Nine section practice paper for the B1 class.',
      teacherProfileId: 'profile-teacher-1', batchId: 'batch-1', format: 'TELC', level: 'B1',
      durationMinutes: 120, passPercent: 60, maxAttempts: 2, status: 'DRAFT',
      questions: [{ id: 'q1', section: 'READING', part: '1', type: 'MULTIPLE_CHOICE', prompt: 'Welcher Titel passt?', passage: 'Ein kurzer Text.', options: ['Titel A', 'Titel B'], answerKey: ['Titel A'], points: 5 }]
    };
    const forbidden = await request(app).post('/api/v1/admin/exams').set('Authorization', 'Bearer token-student').send(payload);
    expect(forbidden.status).toBe(403);
    const created = await request(app).post('/api/v1/admin/exams').set('Authorization', 'Bearer token-admin').send(payload);
    expect(created.status).toBe(201);
    const id = created.body.exam.id;
    const updated = await request(app).put(`/api/v1/admin/exams/${id}`).set('Authorization', 'Bearer token-admin').send({ ...payload, title: 'TELC B1 revised exam' });
    expect(updated.status).toBe(200);
    expect(updated.body.exam.title).toBe('TELC B1 revised exam');
    const published = await request(app).patch(`/api/v1/admin/exams/${id}/status`).set('Authorization', 'Bearer token-admin').send({ status: 'PUBLISHED' });
    expect(published.status).toBe(200);
    const visible = await request(app).get('/api/v1/exams').set('Authorization', 'Bearer token-student');
    expect(visible.body.exams).toHaveLength(1);
    const listed = await request(app).get('/api/v1/admin/exams').set('Authorization', 'Bearer token-admin');
    expect(listed.body.exams).toHaveLength(1);
  });

  it('completes full end-to-end exam flow: teacher publish -> student take/save/submit -> teacher review/grade -> student result & admin overview', async () => {
    const createRes = await request(app)
      .post('/api/v1/exams/teacher')
      .set('Authorization', 'Bearer token-teacher')
      .send({
        title: 'Goethe A1 Mock Exam',
        description: 'Complete listening, reading and writing practice.',
        batchId: 'batch-1',
        format: 'GOETHE',
        level: 'A1',
        durationMinutes: 60,
        passPercent: 60,
        maxAttempts: 2,
        status: 'PUBLISHED',
        questions: [
          {
            id: 'q-read',
            section: 'READING',
            part: '1',
            type: 'MULTIPLE_CHOICE',
            prompt: 'Das Büro ist am Sonntag geschlossen.',
            passage: 'Montag bis Freitag geöffnet. Sonntag geschlossen.',
            options: ['Richtig', 'Falsch'],
            answerKey: ['Richtig'],
            points: 4
          },
          {
            id: 'q-listen',
            section: 'LISTENING',
            part: '1',
            type: 'MULTIPLE_CHOICE',
            prompt: 'Wann fährt der Zug?',
            passage: 'Der Zug fährt um neun Uhr ab.',
            options: ['8 Uhr', '9 Uhr'],
            answerKey: ['9 Uhr'],
            points: 4
          },
          {
            id: 'q-write',
            section: 'WRITING',
            part: '1',
            type: 'WRITING',
            prompt: 'Schreiben Sie eine E-Mail.',
            points: 12,
            rubric: '12 Punkte gesamt'
          }
        ]
      });

    expect(createRes.status).toBe(201);
    const examId = createRes.body.exam.id;

    const listRes = await request(app)
      .get('/api/v1/exams')
      .set('Authorization', 'Bearer token-student');
    expect(listRes.status).toBe(200);
    expect(listRes.body.exams).toHaveLength(1);
    expect(listRes.body.exams[0].questions).toBeUndefined();
    expect(listRes.body.exams[0].eligibility).toEqual({ visible: true, action: 'start' });

    const startRes = await request(app)
      .post(`/api/v1/exams/${examId}/start`)
      .set('Authorization', 'Bearer token-student')
      .send({});
    expect(startRes.status).toBe(201);
    const attemptId = startRes.body.attempt.id;

    const openRes = await request(app)
      .get(`/api/v1/exams/attempts/${attemptId}`)
      .set('Authorization', 'Bearer token-student');
    expect(openRes.status).toBe(200);
    expect(openRes.body.exam.questions).toHaveLength(3);
    for (const q of openRes.body.exam.questions) {
      expect(q.answerKey).toBeUndefined();
      expect(q.rubric).toBeUndefined();
    }

    const saveRes = await request(app)
      .put(`/api/v1/exams/attempts/${attemptId}/answers`)
      .set('Authorization', 'Bearer token-student')
      .send({
        answers: {
          'q-read': 'Richtig',
          'q-listen': '9 Uhr',
          'q-write': 'Sehr geehrte Frau Berger, ich komme heute später.'
        }
      });
    expect(saveRes.status).toBe(200);

    const submitRes = await request(app)
      .post(`/api/v1/exams/attempts/${attemptId}/submit`)
      .set('Authorization', 'Bearer token-student')
      .send({});
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.attempt.status).toBe('NEEDS_REVIEW');
    expect(submitRes.body.attempt.score).toBe(8);
    expect(submitRes.body.attempt.maxScore).toBe(20);

    const saveAfterSubmit = await request(app)
      .put(`/api/v1/exams/attempts/${attemptId}/answers`)
      .set('Authorization', 'Bearer token-student')
      .send({ answers: { 'q-read': 'Falsch' } });
    expect(saveAfterSubmit.status).toBe(409);

    const teacherAttemptsRes = await request(app)
      .get(`/api/v1/exams/teacher/${examId}/attempts`)
      .set('Authorization', 'Bearer token-teacher');
    expect(teacherAttemptsRes.status).toBe(200);
    expect(teacherAttemptsRes.body.attempts).toHaveLength(1);

    const gradeRes = await request(app)
      .post(`/api/v1/exams/teacher/attempts/${attemptId}/grade`)
      .set('Authorization', 'Bearer token-teacher')
      .send({
        scores: [{ questionId: 'q-write', points: 10, feedback: 'Klar formuliert.' }],
        teacherFeedback: 'Sehr gute Leistung!'
      });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.attempt.status).toBe('GRADED');
    expect(gradeRes.body.attempt.score).toBe(18);
    expect(gradeRes.body.attempt.maxScore).toBe(20);
    expect(gradeRes.body.attempt.percentage).toBe(90);
    expect(gradeRes.body.attempt.passed).toBe(true);

    const studentAfterGrade = await request(app)
      .get('/api/v1/exams')
      .set('Authorization', 'Bearer token-student');
    expect(studentAfterGrade.status).toBe(200);
    expect(studentAfterGrade.body.exams[0].latestAttempt.status).toBe('GRADED');
    expect(studentAfterGrade.body.exams[0].latestAttempt.score).toBe(18);
    expect(studentAfterGrade.body.exams[0].latestAttempt.teacherFeedback).toBe('Sehr gute Leistung!');

    const adminOverviewRes = await request(app)
      .get('/api/v1/admin/exam-overview/user-student-1')
      .set('Authorization', 'Bearer token-admin');
    expect(adminOverviewRes.status).toBe(200);
    expect(adminOverviewRes.body.exams[0].visible).toBe(true);
    expect(adminOverviewRes.body.exams[0].action).toBe('start');

    // 9. Teacher enrolls another student into batch via Prisma path
    const enrollRes = await request(app)
      .post('/api/v1/teacher/batches/batch-1/enroll')
      .set('Authorization', 'Bearer token-teacher')
      .send({ studentEmail: 'student2@deutschwelt.de' });
    expect(enrollRes.status).toBe(201);
    expect(mockState.batchMemberships.some(m => m.userId === 'user-student-2' && m.batchId === 'batch-1')).toBe(true);
  });
});
