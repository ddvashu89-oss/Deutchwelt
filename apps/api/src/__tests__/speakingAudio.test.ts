import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import fs from 'node:fs/promises';
import path from 'node:path';
import app from '../app.js';
import { store } from '../services/store.js';
import * as googleDrive from '../services/googleDrive.js';
import { env } from '../config/env.js';

describe('Speaking Lab audio upload, teacher routing, and playback', () => {
  beforeEach(() => {
    store.resetSandbox();
    vi.restoreAllMocks();
  });

  async function login(email: string, password?: string) {
    const response = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(200);
    return response.headers['set-cookie'];
  }

  it('delivers student speaking audio to the batch teacher and streams it with range support', async () => {
    const studentCookie = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    const teacherCookie = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const promptId = store.speakingPrompts[0].id;
    const sampleBytes = Buffer.from('OggS-fake-webm-audio-payload-1234567890');

    const uploadRes = await request(app)
      .post(`/api/v1/speaking/prompts/${promptId}/attempts`)
      .set('Cookie', studentCookie)
      .field('durationSeconds', '12')
      .attach('audio', sampleBytes, {
        filename: 'speaking-submission.webm',
        contentType: 'audio/webm;codecs=opus'
      });

    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.success).toBe(true);
    const audioUrl: string = uploadRes.body.attempt.audioUrl;
    expect(audioUrl).toBeTruthy();

    // Teacher submissions and dashboard both surface the speaking attempt
    const teacherSubs = await request(app)
      .get('/api/v1/teacher/submissions')
      .set('Cookie', teacherCookie);
    expect(teacherSubs.status).toBe(200);
    expect(teacherSubs.body.speaking.some((a: any) => a.id === uploadRes.body.attempt.id && a.audioUrl === audioUrl)).toBe(true);

    const teacherDash = await request(app)
      .get('/api/v1/teacher/dashboard')
      .set('Cookie', teacherCookie);
    expect(teacherDash.status).toBe(200);
    expect(teacherDash.body.stats.recentSubmissions.some((s: any) => s.id === uploadRes.body.attempt.id && s.type === 'SPEAKING')).toBe(true);

    // Teacher can play / stream the audio (and range requests work)
    const audioRes = await request(app)
      .get(audioUrl)
      .set('Cookie', teacherCookie);
    expect(audioRes.status).toBe(200);
    expect(audioRes.headers['content-type']).toMatch(/^audio\/webm/);
    expect(audioRes.headers['accept-ranges']).toBe('bytes');

    const rangeRes = await request(app)
      .get(audioUrl)
      .set('Cookie', teacherCookie)
      .set('Range', 'bytes=0-9');
    expect(rangeRes.status).toBe(206);

    // Teacher can grade the speaking attempt
    const gradeRes = await request(app)
      .post(`/api/v1/teacher/speaking/${uploadRes.body.attempt.id}/grade`)
      .set('Cookie', teacherCookie)
      .send({ score: 92, teacherFeedback: 'Sehr deutliche Aussprache!' });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.attempt.status).toBe('GRADED');

    // Clean up local test file if written to disk
    if (audioUrl.startsWith('/uploads/')) {
      const diskPath = path.resolve(env.UPLOAD_DIR, audioUrl.slice('/uploads/'.length));
      await fs.unlink(diskPath).catch(() => undefined);
    }
  });

  it('rejects empty 0-byte audio recordings', async () => {
    const studentCookie = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    const promptId = store.speakingPrompts[0].id;

    const uploadRes = await request(app)
      .post(`/api/v1/speaking/prompts/${promptId}/attempts`)
      .set('Cookie', studentCookie)
      .attach('audio', Buffer.alloc(0), {
        filename: 'empty.webm',
        contentType: 'audio/webm'
      });

    expect(uploadRes.status).toBe(400);
    expect(uploadRes.body.success).toBe(false);
  });

  it('surfaces speaking audio from unassigned students to matching teachers while isolating other batches', async () => {
    const teacher1Cookie = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const student2Cookie = await login('lukas@example.com', process.env.TEST_STUDENT_PASSWORD);
    const adminCookie = await login('admin@deutschwelt.de', process.env.TEST_ADMIN_PASSWORD);

    // Register & approve a new student who has not been assigned to any batch yet
    const newEmail = `unbatched-${Date.now()}@example.com`;
    const reg = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Mara',
      lastName: 'Klein',
      email: newEmail,
      password: 'StudentPassword123',
      consentToTerms: true
    });
    expect(reg.status).toBe(201);
    const maraCookie = reg.headers['set-cookie'];
    const approvalReq = await request(app)
      .post('/api/v1/student/registration/request-approval')
      .set('Cookie', maraCookie)
      .send({ currentLevel: 'A1', learningGoal: 'Speak German fluently', preferredLanguage: 'en' });
    expect(approvalReq.status).toBe(200);
    const approveRes = await request(app)
      .post(`/api/v1/admin/students/${reg.body.user.id}/registration-review`)
      .set('Cookie', adminCookie)
      .send({ decision: 'APPROVE' });
    expect(approveRes.status).toBe(200);

    const a1Prompt = store.speakingPrompts.find(p => p.level === 'A1') || store.speakingPrompts[0];
    const maraUpload = await request(app)
      .post(`/api/v1/speaking/prompts/${a1Prompt.id}/attempts`)
      .set('Cookie', maraCookie)
      .attach('audio', Buffer.from('mara-audio-bytes'), { filename: 'mara.webm', contentType: 'video/webm' });
    expect(maraUpload.status).toBe(201);

    // Student in batch-2 uploads audio (belongs to teacher-2, NOT teacher-1)
    const student2Upload = await request(app)
      .post(`/api/v1/speaking/prompts/${a1Prompt.id}/attempts`)
      .set('Cookie', student2Cookie)
      .attach('audio', Buffer.from('lukas-audio-bytes'), { filename: 'lukas.webm', contentType: 'audio/webm' });
    expect(student2Upload.status).toBe(201);

    const t1Subs = await request(app).get('/api/v1/teacher/submissions').set('Cookie', teacher1Cookie);
    expect(t1Subs.status).toBe(200);
    expect(t1Subs.body.speaking.some((a: any) => a.id === maraUpload.body.attempt.id)).toBe(true);
    expect(t1Subs.body.speaking.some((a: any) => a.id === student2Upload.body.attempt.id)).toBe(false);

    // Admin sees both
    const adminSubs = await request(app).get('/api/v1/teacher/submissions').set('Cookie', adminCookie);
    expect(adminSubs.status).toBe(200);
    expect(adminSubs.body.speaking.some((a: any) => a.id === maraUpload.body.attempt.id)).toBe(true);
    expect(adminSubs.body.speaking.some((a: any) => a.id === student2Upload.body.attempt.id)).toBe(true);

    for (const url of [maraUpload.body.attempt.audioUrl, student2Upload.body.attempt.audioUrl]) {
      if (url?.startsWith('/uploads/')) {
        await fs.unlink(path.resolve(env.UPLOAD_DIR, url.slice('/uploads/'.length))).catch(() => undefined);
      }
    }
  });

  it('normalizes Drive audio Content-Type and enforces batch isolation on /api/v1/files/:fileId', async () => {
    const teacher1Cookie = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const teacher2Cookie = await login('florian@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);

    store.speakingAttempts.push({
      id: 'drive-speaking-1',
      userId: 'user-student-1',
      promptId: store.speakingPrompts[0].id,
      audioUrl: '/api/v1/files/driveAudioFile123',
      status: 'SUBMITTED',
      submittedAt: new Date().toISOString()
    });

    vi.spyOn(googleDrive, 'streamDriveFile').mockResolvedValue(
      new Response(Buffer.from('fake-drive-audio'), {
        status: 200,
        headers: {
          'content-type': 'video/webm',
          'content-length': '16'
        }
      })
    );

    const allowedRes = await request(app)
      .get('/api/v1/files/driveAudioFile123')
      .set('Cookie', teacher1Cookie);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['content-type']).toBe('audio/webm');
    expect(allowedRes.headers['accept-ranges']).toBe('bytes');

    const deniedRes = await request(app)
      .get('/api/v1/files/driveAudioFile123')
      .set('Cookie', teacher2Cookie);
    expect(deniedRes.status).toBe(404);
  });

  it('stores and streams speaking audio via fallback /api/v1/speaking/audio/:id on serverless when Drive is unavailable', async () => {
    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    try {
      const studentCookie = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
      const teacher1Cookie = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
      const teacher2Cookie = await login('florian@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
      const promptId = store.speakingPrompts[0].id;
      const sampleBytes = Buffer.from('serverless-fallback-audio-bytes-0123456789');

      const uploadRes = await request(app)
        .post(`/api/v1/speaking/prompts/${promptId}/attempts`)
        .set('Cookie', studentCookie)
        .attach('audio', sampleBytes, { filename: 'speaking-submission.mp4', contentType: 'audio/mp4;codecs=mp4a.40.2' });

      expect(uploadRes.status).toBe(201);
      const audioUrl: string = uploadRes.body.attempt.audioUrl;
      expect(audioUrl).toMatch(/^\/api\/v1\/speaking\/audio\//);

      const t1Play = await request(app).get(audioUrl).set('Cookie', teacher1Cookie);
      expect(t1Play.status).toBe(200);
      expect(t1Play.headers['content-type']).toBe('audio/mp4');
      expect(t1Play.headers['accept-ranges']).toBe('bytes');
      expect(Buffer.from(t1Play.body)).toEqual(sampleBytes);

      const t1Range = await request(app).get(audioUrl).set('Cookie', teacher1Cookie).set('Range', 'bytes=0-9');
      expect(t1Range.status).toBe(206);
      expect(t1Range.headers['content-range']).toBe(`bytes 0-9/${sampleBytes.length}`);

      const t2Denied = await request(app).get(audioUrl).set('Cookie', teacher2Cookie);
      expect(t2Denied.status).toBe(403);
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });
});
