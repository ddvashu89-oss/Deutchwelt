import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { store } from '../services/store.js';

describe('admin student batch management', () => {
  beforeEach(() => store.resetSandbox());

  async function login(email: string, password: string | undefined) {
    const response = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(response.status).toBe(200);
    return response.headers['set-cookie'];
  }

  it('shows assigned teachers and records add, transfer, and removal', async () => {
    const admin = await login('admin@deutschwelt.de', process.env.TEST_ADMIN_PASSWORD);
    const teacher = await login('teacher@deutschwelt.de', process.env.TEST_TEACHER_PASSWORD);
    const studentCookie = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    const student = store.users.find(user => user.email === 'student@deutschwelt.de')!;

    const before = await request(app).get('/api/v1/admin/students').set('Cookie', admin);
    expect(before.status).toBe(200);
    expect(before.body.students.find((item: any) => item.id === student.id).batches[0].teachers[0].name).toBeTruthy();

    const transfer = await request(app).post(`/api/v1/admin/students/${student.id}/batches/transfer`).set('Cookie', admin)
      .send({ fromBatchId: 'batch-1', toBatchId: 'batch-2' });
    expect(transfer.status).toBe(200);
    expect(store.batchMemberships.find(m => m.userId === student.id && m.batchId === 'batch-1')?.status).toBe('DROPPED');
    expect(store.batchMemberships.find(m => m.userId === student.id && m.batchId === 'batch-2')?.status).toBe('ACTIVE');

    const materials = await request(app).get('/api/v1/student/materials').set('Cookie', studentCookie);
    expect(materials.status).toBe(200);
    expect(materials.body.materials.every((item: any) => item.batchId !== 'batch-1')).toBe(true);

    const roster = await request(app).get('/api/v1/teacher/batches').set('Cookie', teacher);
    expect(roster.status).toBe(200);
    expect(roster.body.batches.find((batch: any) => batch.id === 'batch-1').memberships.some((member: any) => member.userId === student.id)).toBe(false);

    const add = await request(app).post(`/api/v1/admin/students/${student.id}/batches`).set('Cookie', admin).send({ batchId: 'batch-1' });
    expect(add.status).toBe(201);
    expect(store.batchMemberships.filter(m => m.userId === student.id && m.batchId === 'batch-1')).toHaveLength(1);

    const remove = await request(app).delete(`/api/v1/admin/students/${student.id}/batches/batch-2`).set('Cookie', admin);
    expect(remove.status).toBe(200);

    const after = await request(app).get('/api/v1/admin/students').set('Cookie', admin);
    expect(after.body.students.find((item: any) => item.id === student.id).batches.map((batch: any) => batch.id)).toEqual(['batch-1']);

    const history = await request(app).get(`/api/v1/admin/students/${student.id}/batch-history`).set('Cookie', admin);
    expect(history.status).toBe(200);
    expect(history.body.history.map((entry: any) => entry.action)).toEqual([
      'REMOVE_STUDENT_FROM_BATCH', 'ENROLL_STUDENT_IN_BATCH', 'TRANSFER_STUDENT_BATCH'
    ]);
    expect(history.body.history[0].actor).toBeTruthy();
  });

  it('rejects non-admin changes and prevents duplicate or over-capacity enrollment', async () => {
    const admin = await login('admin@deutschwelt.de', process.env.TEST_ADMIN_PASSWORD);
    const studentCookie = await login('student@deutschwelt.de', process.env.TEST_STUDENT_PASSWORD);
    const student = store.users.find(user => user.email === 'student@deutschwelt.de')!;

    const denied = await request(app).post(`/api/v1/admin/students/${student.id}/batches`).set('Cookie', studentCookie).send({ batchId: 'batch-2' });
    expect(denied.status).toBe(403);

    const duplicate = await request(app).post(`/api/v1/admin/students/${student.id}/batches`).set('Cookie', admin).send({ batchId: 'batch-1' });
    expect(duplicate.status).toBe(409);

    const batch = store.batches.find(item => item.id === 'batch-2')!;
    batch.maxStudents = 1;
    const full = await request(app).post(`/api/v1/admin/students/${student.id}/batches`).set('Cookie', admin).send({ batchId: 'batch-2' });
    expect(full.status).toBe(409);
    expect(store.batchMemberships.some(m => m.userId === student.id && m.batchId === 'batch-2')).toBe(false);
  });
});
