import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { store } from '../services/store.js';

vi.mock('../services/emailDelivery.js', () => ({ sendTransactionalEmail: vi.fn(async () => false) }));

const applicant = (email: string) => ({
  firstName: 'Teacher', lastName: 'Example', email,
  germanProficiency: 'C1', teachingExperienceYears: 3,
  qualifications: 'German studies degree', specialization: 'Adult beginners',
  availability: 'Weekdays, Asia/Kolkata', motivation: 'I enjoy helping new students speak German with confidence.',
  preferredLanguage: 'en', consentToPrivacy: true
});

const encodedDocument = (name = 'cv.pdf', data = Buffer.from('%PDF-1.4\n')) =>
  JSON.stringify({ name, mimeType: 'application/pdf', data: data.toString('base64') });

afterEach(() => {
  store.teacherApplications = store.teacherApplications.filter((item: any) => !item.email.startsWith('teacher-upload-test-'));
});

describe('teacher application document upload', () => {
  it('accepts a text-only multipart CV and optional certificate', async () => {
    const email = `teacher-upload-test-${Date.now()}@example.com`;
    const response = await request(app).post('/api/v1/teacher-applications')
      .field('application', JSON.stringify(applicant(email)))
      .field('cvEncoded', encodedDocument())
      .field('certificatesEncoded', encodedDocument('certificate.pdf'));

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    const saved = store.teacherApplications.find((item: any) => item.email === email) as any;
    expect(saved.documents.cv.fileName).toBe('cv.pdf');
    expect(saved.documents.certificates[0].fileName).toBe('certificate.pdf');
    expect(Buffer.from(saved.documents.cv.localData, 'base64').toString()).toBe('%PDF-1.4\n');
  });

  it('rejects invalid encoded documents before creating an application', async () => {
    const email = `teacher-upload-test-invalid-${Date.now()}@example.com`;
    const response = await request(app).post('/api/v1/teacher-applications')
      .field('application', JSON.stringify(applicant(email)))
      .field('cvEncoded', JSON.stringify({ name: 'cv.pdf', mimeType: 'application/pdf', data: 'not-base64' }));

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('APPLICATION_DOCUMENT_INVALID');
    expect(store.teacherApplications.some((item: any) => item.email === email)).toBe(false);
  });
});
