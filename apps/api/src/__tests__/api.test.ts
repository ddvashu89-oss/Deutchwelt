import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { store } from '../services/store.js';

describe('DeutschWelt API End-to-End Route Integration Tests', () => {
  it('GET /api/v1/health returns 200 and healthy status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('DeutschWelt API');
  });

  it('GET /api/v1/courses returns published German courses', async () => {
    const res = await request(app).get('/api/v1/courses');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.courses)).toBe(true);
    expect(res.body.courses.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/courses/:slug returns course details and curriculum', async () => {
    const res = await request(app).get('/api/v1/courses/deutsch-a1-beginner-intensiv');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.course.level).toBe('A1');
    expect(Array.isArray(res.body.course.units)).toBe(true);
  });

  it('POST /api/v1/enquiries accepts valid inquiries', async () => {
    const res = await request(app)
      .post('/api/v1/enquiries')
      .send({
        name: 'Sophie Miller',
        email: 'sophie.miller@example.com',
        phone: '+44 7911 123456',
        level: 'A2',
        message: 'I am interested in preparing for the Goethe-Zertifikat A2 examination.',
        consentToContact: true
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('POST /api/v1/auth/login validates credentials accurately', async () => {
    // Valid student login
    const validRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'student@deutschwelt.de',
        password: process.env.TEST_STUDENT_PASSWORD
      });

    expect(validRes.status).toBe(200);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.user.email).toBe('student@deutschwelt.de');
    expect(validRes.header['set-cookie']).toBeDefined();

    // Invalid password
    const invalidRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'student@deutschwelt.de',
        password: 'WrongPassword!'
      });

    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.success).toBe(false);
  });

  it('lets a new student sign up and request approval without email verification', async () => {
    const email = `new-student-${Date.now()}@example.com`;
    const password = 'StudentPassword123';
    const registration = await request(app).post('/api/v1/auth/register').send({
      firstName: 'New',
      lastName: 'Student',
      email,
      password,
      consentToTerms: true
    });

    expect(registration.status).toBe(201);
    expect(registration.body.user.email).toBe(email);
    expect(registration.body.user.studentProfile.registrationStatus).toBe('ONBOARDING');
    expect(registration.body.verificationEmailSent).toBeUndefined();
    expect(store.emailVerificationTokens.some((item) => item.userId === registration.body.user.id)).toBe(false);

    const dashboard = await request(app)
      .get('/api/v1/student/dashboard')
      .set('Cookie', registration.headers['set-cookie']);
    expect(dashboard.status).toBe(403);

    const onboarding = await request(app)
      .patch('/api/v1/student/registration')
      .set('Cookie', registration.headers['set-cookie'])
      .send({ currentLevel: 'A1', learningGoal: 'Practice German every day', preferredLanguage: 'en' });
    expect(onboarding.status).toBe(200);

    const approval = await request(app)
      .post('/api/v1/student/registration/request-approval')
      .set('Cookie', registration.headers['set-cookie']);
    expect(approval.status).toBe(200);
    expect(approval.body.profile.registrationStatus).toBe('PENDING_APPROVAL');

    const login = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe(email);
  });

  it('submits onboarding details and approval request together', async () => {
    const email = `one-step-registration-${Date.now()}@example.com`;
    const registration = await request(app).post('/api/v1/auth/register').send({
      firstName: 'One', lastName: 'Step', email, password: 'StudentPassword123', consentToTerms: true
    });
    expect(registration.status).toBe(201);
    const cookie = registration.headers['set-cookie'];
    const approval = await request(app).post('/api/v1/student/registration/request-approval')
      .set('Cookie', cookie)
      .send({ phone: '+91 9876543210', currentLevel: 'A1', learningGoal: 'Learn German for work', preferredLanguage: 'en' });
    expect(approval.status).toBe(200);
    expect(approval.body.profile.registrationStatus).toBe('PENDING_APPROVAL');
    expect(approval.body.profile.learningGoal).toBe('Learn German for work');
    expect(approval.body.profile.registrationRequestedAt).toBeTruthy();
    expect(store.users.find(user => user.email === email)?.phone).toBe('+91 9876543210');
  });

  it('shows only unfinished account-created students in the admin registration tab', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@deutschwelt.de', password: process.env.TEST_ADMIN_PASSWORD
    });
    expect(adminLogin.status).toBe(200);
    const adminCookie = adminLogin.headers['set-cookie'];
    const email = `unfinished-${Date.now()}@example.com`;
    const registration = await request(app).post('/api/v1/auth/register').send({
      firstName: 'Unfinished', lastName: 'Learner', email,
      password: 'StudentPassword123', consentToTerms: true
    });
    expect(registration.status).toBe(201);
    const studentCookie = registration.headers['set-cookie'];
    const studentId = registration.body.user.id;

    const before = await request(app).get('/api/v1/admin/registration-progress').set('Cookie', adminCookie);
    expect(before.status).toBe(200);
    expect(before.body.students.find((student: any) => student.id === studentId)).toMatchObject({
      email, stage: 'ACCOUNT_CREATED', registrationStatus: 'ONBOARDING'
    });
    expect(before.body.students.find((student: any) => student.id === studentId).passwordHash).toBeUndefined();
    const forbidden = await request(app).get('/api/v1/admin/registration-progress').set('Cookie', studentCookie);
    expect(forbidden.status).toBe(403);

    const draft = await request(app).patch('/api/v1/student/registration').set('Cookie', studentCookie).send({
      currentLevel: 'B1', learningGoal: 'G', preferredLanguage: 'hi'
    });
    expect(draft.status).toBe(200);
    const partial = await request(app).get('/api/v1/admin/registration-progress').set('Cookie', adminCookie);
    expect(partial.body.students.find((student: any) => student.id === studentId)).toMatchObject({
      stage: 'DETAILS_STARTED', currentLevel: 'B1', learningGoal: 'G'
    });
    const incomplete = await request(app).post('/api/v1/student/registration/request-approval').set('Cookie', studentCookie);
    expect(incomplete.status).toBe(400);

    const submitted = await request(app).post('/api/v1/student/registration/request-approval').set('Cookie', studentCookie).send({
      currentLevel: 'B1', learningGoal: 'Prepare for the B1 exam', preferredLanguage: 'hi'
    });
    expect(submitted.status).toBe(200);
    const after = await request(app).get('/api/v1/admin/registration-progress').set('Cookie', adminCookie);
    expect(after.body.students.some((student: any) => student.id === studentId)).toBe(false);

    const review = await request(app).post(`/api/v1/admin/students/${studentId}/registration-review`)
      .set('Cookie', adminCookie).send({ decision: 'REJECT', reviewNote: 'Please clarify your learning goal.' });
    expect(review.status).toBe(200);
    const needsRevision = await request(app).get('/api/v1/admin/registration-progress').set('Cookie', adminCookie);
    expect(needsRevision.body.students.find((student: any) => student.id === studentId)).toMatchObject({
      stage: 'CHANGES_REQUESTED', reviewNote: 'Please clarify your learning goal.'
    });
  });

  it('Protected route rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/v1/student/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects a student session from admin analytics without reporting a database failure', async () => {
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'student@deutschwelt.de',
      password: process.env.TEST_STUDENT_PASSWORD
    });
    expect(login.status).toBe(200);

    const analytics = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Cookie', login.headers['set-cookie']);
    expect(analytics.status).toBe(403);
    expect(analytics.body.success).toBe(false);
    expect(analytics.body.error).toMatch(/permission|access|role/i);
  });
});
