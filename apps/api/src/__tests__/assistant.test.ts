import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { env } from '../config/env.js';
import { normalizeTurns } from '../modules/ai/assistantGuide.js';
import { generateGeminiText } from '../services/gemini.js';

const originalKey = env.GEMINI_API_KEY;
const originalModel = env.GEMINI_MODEL;

afterEach(() => {
  env.GEMINI_API_KEY = originalKey;
  env.GEMINI_MODEL = originalModel;
  vi.unstubAllGlobals();
});

describe('assistant reliability', () => {
  it('removes the UI greeting before sending conversation history', () => {
    expect(normalizeTurns([
      { role: 'model', text: 'Welcome!' },
      { role: 'user', text: '  Where are my exams?  ' }
    ], 10)).toEqual([{ role: 'user', text: 'Where are my exams?' }]);
  });

  it('answers platform and grammar questions without an AI key', async () => {
    env.GEMINI_API_KEY = '';
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'student@deutschwelt.de', password: process.env.TEST_STUDENT_PASSWORD
    });
    expect(login.status).toBe(200);
    const cookie = login.headers['set-cookie'];

    const help = await request(app).post('/api/v1/ai/help-chat').set('Cookie', cookie).send({
      messages: [{ role: 'model', text: 'Welcome!' }, { role: 'user', text: 'Where is my mock exam?' }]
    });
    expect(help.status).toBe(200);
    expect(help.body.mode).toBe('guide');
    expect(help.body.reply).toContain('Exams');

    const tutor = await request(app).post('/api/v1/ai/chat').set('Cookie', cookie).send({
      messages: [{ role: 'user', text: 'Explain weil and denn' }]
    });
    expect(tutor.status).toBe(200);
    expect(tutor.body.mode).toBe('guide');
    expect(tutor.body.reply).toContain('weil');
  });

  it('uses the supported model and accepts a text reply', async () => {
    env.GEMINI_API_KEY = 'test-key';
    env.GEMINI_MODEL = 'gemini-2.5-flash';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'Hallo!' }] } }] })
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await generateGeminiText([{ role: 'user', text: 'Hallo' }], 'Be kind')).toBe('Hallo!');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain('/gemini-3.5-flash-lite:generateContent');
    const body = JSON.parse(options.body);
    expect(body.generationConfig.temperature).toBeUndefined();
    expect(body.contents).toEqual([{ role: 'user', parts: [{ text: 'Hallo' }] }]);
  });

  it('gives teacher-specific guidance and blocks unauthenticated use', async () => {
    env.GEMINI_API_KEY = '';
    const anonymous = await request(app).post('/api/v1/ai/help-chat').send({ messages: [{ role: 'user', text: 'How do I add a student?' }] });
    expect(anonymous.status).toBe(401);

    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'teacher@deutschwelt.de', password: process.env.TEST_TEACHER_PASSWORD
    });
    expect(login.status).toBe(200);
    const answer = await request(app).post('/api/v1/ai/help-chat').set('Cookie', login.headers['set-cookie']).send({
      messages: [{ role: 'user', text: 'How do I add a student to my batch?' }]
    });
    expect(answer.status).toBe(200);
    expect(answer.body.reply).toContain('Add Student');
  });
});
