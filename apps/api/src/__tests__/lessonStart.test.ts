import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { store } from '../services/store.js';
import { learningPath } from '../modules/student/learningPath.js';

const first = 'lesson-a1-1-1';
const second = 'lesson-a1-1-2';
const start = (id: string) => `/api/v1/lessons/${id}/start`;

async function login(email = 'student@deutschwelt.de') {
  const response = await request(app).post('/api/v1/auth/login')
    .send({ email, password: process.env.TEST_STUDENT_PASSWORD }).expect(200);
  return response.headers['set-cookie'];
}

async function dashboard(cookie: string) {
  const response = await request(app).get('/api/v1/student/dashboard').set('Cookie', cookie).expect(200);
  return response.body.stats;
}

describe('student lesson starts', () => {
  beforeEach(() => {
    store.resetSandbox();
    store.lessonProgress = [];
    store.enrollments[0].progressPercentage = 0;
  });

  it('does not count enrollment or a suggested lesson as a start', async () => {
    const stats = await dashboard(await login());
    expect(stats.hasStartedLearning).toBe(false);
    expect(stats.continueLesson.id).toBe(first);
    expect(stats.enrollments[0].hasStarted).toBe(false);
  });

  it('resumes an unfinished lesson in a fresh session without awarding credit', async () => {
    const cookie = await login();
    await request(app).post(start(second)).set('Cookie', cookie).expect(200);
    await request(app).post(start(second)).set('Cookie', cookie).expect(200);
    const stats = await dashboard(await login());
    expect(store.lessonProgress).toHaveLength(1);
    expect(stats.hasStartedLearning).toBe(true);
    expect(stats.continueLesson.id).toBe(second);
    expect(stats.completedLessonsCount).toBe(0);
    expect(stats.enrollments[0]).toMatchObject({ hasStarted: true, progressPercentage: 0 });
    expect((await dashboard(await login('lukas@example.com'))).hasStartedLearning).toBe(false);
  });

  it('advances after completion and never resets credit on a repeated start', async () => {
    const cookie = await login();
    await request(app).post(start(first)).set('Cookie', cookie).expect(200);
    await request(app).post(`/api/v1/lessons/${first}/complete`).set('Cookie', cookie).expect(200);
    await request(app).post(start(first)).set('Cookie', cookie).expect(200);
    const stats = await dashboard(cookie);
    expect(stats.completedLessonsCount).toBe(1);
    expect(stats.enrollments[0].completedLessonIds).toEqual([first]);
    expect(stats.continueLesson.id).toBe(second);
  });

  it('rejects anonymous, unenrolled and unpublished starts', async () => {
    await request(app).post(start(first)).expect(401);
    await request(app).post(start(first)).set('Cookie', await login('lukas@example.com')).expect(403);
    store.lessons[0].status = 'DRAFT';
    const cookie = await login();
    await request(app).post(start(first)).set('Cookie', cookie).expect(403);
    expect((await dashboard(cookie)).continueLesson.id).toBe(second);
    expect(store.lessonProgress).toHaveLength(0);
  });

  it('prefers the latest unfinished lesson across active courses', () => {
    const courses = ['a', 'b', 'c'].map(id => ({
      id, courseId: id, progressPercentage: 0, status: id === 'c' ? 'PAUSED' : 'ACTIVE',
      course: { slug: id, title: id, level: 'A1', units: [{ title: 'Unit', lessons: [{ id, title: id }] }] }
    }));
    const path = learningPath(courses, courses.map(({ id }, index) => ({
      lessonId: id, isCompleted: false, updatedAt: new Date(index + 1)
    })));
    expect(path.continueLesson?.id).toBe('b');
  });
});
