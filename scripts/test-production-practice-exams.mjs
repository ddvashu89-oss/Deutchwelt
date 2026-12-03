import 'dotenv/config';

if (process.env.PRODUCTION_EXAM_TEST_CONFIRM !== 'yes') throw new Error('Set PRODUCTION_EXAM_TEST_CONFIRM=yes to run the Production exam test.');

const baseUrl = process.env.EXAM_PUBLISH_BASE_URL || 'https://deutchwelt.vercel.app/api/v1';
const studentEmail = process.env.SEED_STUDENT_EMAIL;
const studentPassword = process.env.SEED_STUDENT_PASSWORD;
const teacherEmail = process.env.SEED_TEACHER_EMAIL;
const teacherPassword = process.env.SEED_TEACHER_PASSWORD;
const titles = ['DeutschWelt A1 telc-Style Full Practice Exam', 'DeutschWelt A1 Goethe-Style Full Practice Exam'];
if (!studentEmail || !studentPassword || !teacherEmail || !teacherPassword) throw new Error('Student and teacher test credentials are not configured.');

async function fetchJson(path, options = {}, cookie = '', attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        signal: AbortSignal.timeout(45_000),
        headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...options.headers }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(`${response.status} ${data.error || data.message || response.statusText}`);
        error.status = response.status;
        throw error;
      }
      return { response, data };
    } catch (error) {
      lastError = error;
      if (error.status || attempt === attempts) throw error;
      await new Promise(resolve => setTimeout(resolve, attempt * 1_000));
    }
  }
  throw lastError;
}

async function login(email, password) {
  const { response } = await fetchJson('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  if (!cookie) throw new Error('Login did not return a session cookie.');
  return cookie;
}

let studentCookie = '';
let teacherCookie = '';
try {
  [studentCookie, teacherCookie] = await Promise.all([login(studentEmail, studentPassword), login(teacherEmail, teacherPassword)]);
  const [{ data: studentList }, { data: teacherList }] = await Promise.all([
    fetchJson('/exams', {}, studentCookie),
    fetchJson('/exams/teacher', {}, teacherCookie)
  ]);
  const studentExams = (studentList.exams || []).filter(exam => titles.includes(exam.title));
  const teacherExams = (teacherList.exams || []).filter(exam => titles.includes(exam.title));
  if (studentExams.length !== 2 || teacherExams.length !== 2) throw new Error('Both practice exams are not visible to their intended roles.');
  if (studentExams.some(exam => Object.hasOwn(exam, 'questions'))) throw new Error('The student exam list exposed question data.');

  let studentTeacherAccessBlocked = false;
  try { await fetchJson('/exams/teacher', {}, studentCookie, 1); }
  catch (error) { studentTeacherAccessBlocked = error.status === 403; }
  if (!studentTeacherAccessBlocked) throw new Error('A student could access the teacher exam endpoint.');

  const results = [];
  for (const exam of studentExams) {
    const teacherExam = teacherExams.find(item => item.id === exam.id);
    const expectedParts = exam.format === 'TELC' ? 9 : 10;
    const parts = new Set(teacherExam.questions.map(question => `${question.section}:${question.part || ''}`));
    if (parts.size !== expectedParts) throw new Error(`${exam.format} has ${parts.size} parts instead of ${expectedParts}.`);

    let attemptId;
    if (exam.eligibility.action === 'resume' && exam.latestAttempt?.id) attemptId = exam.latestAttempt.id;
    else if (exam.eligibility.action === 'start') {
      const { data: started } = await fetchJson(`/exams/${exam.id}/start`, { method: 'POST', body: '{}' }, studentCookie);
      attemptId = started.attempt.id;
    } else throw new Error(`${exam.format} cannot be started or resumed: ${exam.eligibility.action}.`);

    const { data: opened } = await fetchJson(`/exams/attempts/${attemptId}`, {}, studentCookie);
    if (opened.exam.questions.some(question => Object.hasOwn(question, 'answerKey') || Object.hasOwn(question, 'rubric'))) throw new Error(`${exam.format} exposed protected grading data.`);

    const answers = Object.fromEntries(teacherExam.questions.map(question => [
      question.id,
      ['WRITING', 'SPEAKING'].includes(question.type) ? 'Dies ist eine vollständige Testantwort für die automatische End-to-End-Prüfung.' : question.answerKey[0]
    ]));
    await fetchJson(`/exams/attempts/${attemptId}/answers`, { method: 'PUT', body: JSON.stringify({ answers }) }, studentCookie);
    const { data: reopened } = await fetchJson(`/exams/attempts/${attemptId}`, {}, studentCookie);
    if (Object.keys(reopened.attempt.answers || {}).length !== teacherExam.questions.length) throw new Error(`${exam.format} did not persist every answer.`);

    const { data: submitted } = await fetchJson(`/exams/attempts/${attemptId}/submit`, { method: 'POST', body: '{}' }, studentCookie);
    if (submitted.attempt.status !== 'NEEDS_REVIEW') throw new Error(`${exam.format} was not routed to teacher review.`);

    const { data: attemptData } = await fetchJson(`/exams/teacher/${exam.id}/attempts`, {}, teacherCookie);
    const attempt = attemptData.attempts.find(item => item.id === attemptId && item.user.email === studentEmail);
    if (!attempt) throw new Error(`${exam.format} is missing from the teacher review queue.`);
    const scores = attemptData.questions.filter(question => ['WRITING', 'SPEAKING'].includes(question.type)).map(question => ({ questionId: question.id, points: question.points, feedback: 'Automated end-to-end verification passed.' }));
    const { data: graded } = await fetchJson(`/exams/teacher/attempts/${attempt.id}/grade`, { method: 'POST', body: JSON.stringify({ scores, teacherFeedback: 'Automated Production verification passed.' }) }, teacherCookie);
    if (graded.attempt.status !== 'GRADED' || graded.attempt.percentage !== 100 || graded.attempt.passed !== true) throw new Error(`${exam.format} final grading failed.`);

    results.push({ format: exam.format, questions: teacherExam.questions.length, parts: parts.size, answersPersisted: true, submitted: true, teacherReview: true, finalPercentage: graded.attempt.percentage, passed: graded.attempt.passed });
  }
  console.log(JSON.stringify({ success: true, roleSecurity: true, answerKeysHidden: true, exams: results }));
} finally {
  await Promise.allSettled([
    studentCookie ? fetchJson('/auth/logout', { method: 'POST', body: '{}' }, studentCookie, 1) : Promise.resolve(),
    teacherCookie ? fetchJson('/auth/logout', { method: 'POST', body: '{}' }, teacherCookie, 1) : Promise.resolve()
  ]);
}
