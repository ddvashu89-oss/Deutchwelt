import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { store } from '../services/store.js';
import { GermanLevel } from '@deutschwelt/shared';

describe('assignment and teacher resource boundaries', () => {
  beforeEach(() => store.resetSandbox());

  async function login(email: string, password?: string) {
    const response = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(200);
    return response.headers['set-cookie'];
  }

  it('shows assignments only to students in the target batch', async () => {
    const firstStudent = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    const secondStudent = await login('lukas@example.com', process.env.TEST_STUDENT_PASSWORD);
    const assignment = { ...store.assignments[0], id: 'private-batch-assignment', batchId: 'batch-2', teacherId: 'profile-teacher-2', level: GermanLevel.B1 };
    store.assignments.push(assignment);

    const list = await request(app).get('/api/v1/assignments').set('Cookie', firstStudent);
    expect(list.body.assignments.some((item: any) => item.id === assignment.id)).toBe(false);
    expect((await request(app).get(`/api/v1/assignments/${assignment.id}`).set('Cookie', firstStudent)).status).toBe(404);
    expect((await request(app).post(`/api/v1/assignments/${assignment.id}/submissions`).set('Cookie', firstStudent).send({ content: 'Antwort' })).status).toBe(404);
    expect((await request(app).get(`/api/v1/assignments/${assignment.id}`).set('Cookie', secondStudent)).status).toBe(200);
  });

  it('prevents late submissions and changes after final submission', async () => {
    const student = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    store.assignments.push({ ...store.assignments[0], id: 'fresh-assignment', batchId: 'batch-1' });
    const url = '/api/v1/assignments/fresh-assignment/submissions';
    expect((await request(app).post(url).set('Cookie', student).send({ content: 'Antwort' })).status).toBe(200);
    expect((await request(app).post(url).set('Cookie', student).send({ content: 'Overwritten' })).status).toBe(409);
    store.assignments.push({ ...store.assignments[0], id: 'late-assignment', batchId: 'batch-1', dueDate: new Date(Date.now() - 1000).toISOString() });
    expect((await request(app).post('/api/v1/assignments/late-assignment/submissions').set('Cookie', student).send({ content: 'Late' })).status).toBe(409);
  });

  it('requires the teacher to own the batch before creating or grading work', async () => {
    const teacher = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const payload = { title: 'Writing task', description: 'Write a letter', instructions: 'At least 100 words', level: GermanLevel.B1, batchId: 'batch-2', dueDate: new Date(Date.now() + 86400000).toISOString(), maxPoints: 100 };
    expect((await request(app).post('/api/v1/teacher/assignments').set('Cookie', teacher).send(payload)).status).toBe(403);
    expect((await request(app).post('/api/v1/teacher/assignments').set('Cookie', teacher).send({ ...payload, batchId: 'batch-1', level: GermanLevel.A1 })).status).toBe(201);
    store.submissions.push({ id: 'foreign-submission', assignmentId: 'assign-1', userId: 'user-student-2', status: 'SUBMITTED', content: 'Hello' });
    expect((await request(app).post('/api/v1/teacher/submissions/foreign-submission/grade').set('Cookie', teacher).send({ score: 80 })).status).toBe(403);
    store.speakingAttempts.push({ id: 'foreign-speaking', userId: 'user-student-2', promptId: 'sp-1', status: 'SUBMITTED' });
    expect((await request(app).post('/api/v1/teacher/speaking/foreign-speaking/grade').set('Cookie', teacher).send({ score: 80 })).status).toBe(403);
  });

  it('requires an actual material file or URL and unique account passwords', async () => {
    const teacher = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const admin = await login('admin@deutschwelt.de', process.env.TEST_ADMIN_PASSWORD);
    expect((await request(app).post('/api/v1/teacher/materials').set('Cookie', teacher).send({ title: 'Worksheet', batchId: 'batch-1' })).status).toBe(400);
    expect((await request(app).post('/api/v1/admin/teachers').set('Cookie', admin).send({ firstName: 'New', lastName: 'Teacher', email: 'new@example.com' })).status).toBe(400);
    expect((await request(app).post('/api/v1/admin/students').set('Cookie', admin).send({ firstName: 'New', lastName: 'Student', email: 'studentnew@example.com', password: 'short' })).status).toBe(400);
  });

  it('lets admins create a batch with valid dates and teacher assignment', async () => {
    const admin = await login('admin@deutschwelt.de', process.env.TEST_ADMIN_PASSWORD);
    const payload = { name: 'New A1 cohort', level: GermanLevel.A1, startDate: '2027-01-05', endDate: '2027-03-05', maxStudents: 20, teacherProfileId: 'profile-teacher-1' };
    expect((await request(app).post('/api/v1/admin/batches').set('Cookie', admin).send({ ...payload, endDate: '2027-01-01' })).status).toBe(400);
    const created = await request(app).post('/api/v1/admin/batches').set('Cookie', admin).send(payload);
    expect(created.status).toBe(200);
    const listed = await request(app).get('/api/v1/admin/batches').set('Cookie', admin);
    expect(listed.body.batches.find((batch: any) => batch.id === created.body.batch.id).assignedTeachers[0].name).toBeTruthy();
  });
});
