import 'dotenv/config';

const baseUrl = process.env.EXAM_PUBLISH_BASE_URL || 'https://deutchwelt.vercel.app/api/v1';
const email = process.env.SEED_TEACHER_EMAIL;
const password = process.env.SEED_TEACHER_PASSWORD;
const title = 'DeutschWelt A1 Goethe-Style Full Practice Exam';

if (!email || !password) throw new Error('SEED_TEACHER_EMAIL and SEED_TEACHER_PASSWORD are required.');

async function request(path, options = {}, cookie = '') {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    signal: AbortSignal.timeout(30_000),
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...options.headers }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${data.error || data.message || response.statusText}`);
  return { response, data };
}

const login = await request('/auth/login', {
  method: 'POST',
  body: JSON.stringify({ email, password })
});
const cookie = login.response.headers.get('set-cookie')?.split(';')[0];
if (!cookie) throw new Error('Teacher login did not return a session cookie.');

const [{ data: examData }, { data: batchData }] = await Promise.all([
  request('/exams/teacher', {}, cookie),
  request('/teacher/batches', {}, cookie)
]);

const existing = (examData.exams || []).find(exam => exam.title === title);
if (existing) {
  console.log(JSON.stringify({ created: false, id: existing.id, title: existing.title, status: existing.status }));
  process.exit(0);
}

const batches = batchData.batches || [];
const batch = batches.find(item => item.id === 'batch-a1-berlin') || batches.find(item => item.level === 'A1') || batches[0];
if (!batch) throw new Error('The teacher has no assigned batch for this practice exam.');

const mc = (id, section, part, prompt, passage, options, answer, points = 2, instructions) => ({
  id, section, part, type: 'MULTIPLE_CHOICE', prompt, passage, options, answerKey: [answer], points, instructions
});

const questions = [
  mc('goethe-a1-r1-1', 'READING', '1', 'Das Geschäft ist am Sonntag geöffnet.', 'ÖFFNUNGSZEITEN\nMontag–Freitag: 9–19 Uhr\nSamstag: 9–14 Uhr\nSonntag: geschlossen', ['Richtig', 'Falsch'], 'Falsch', 2, 'Lesen Sie den Text und entscheiden Sie: Richtig oder Falsch.'),
  mc('goethe-a1-r1-2', 'READING', '1', 'Am Samstag schließt das Geschäft um 14 Uhr.', 'ÖFFNUNGSZEITEN\nMontag–Freitag: 9–19 Uhr\nSamstag: 9–14 Uhr\nSonntag: geschlossen', ['Richtig', 'Falsch'], 'Richtig'),
  mc('goethe-a1-r2-1', 'READING', '2', 'Wann feiert Jonas?', 'Hallo Maria,\nich feiere am Samstag meinen Geburtstag. Die Party beginnt um 17 Uhr bei mir zu Hause. Bitte bring keine Getränke mit.\nLiebe Grüße\nJonas', ['Am Freitag', 'Am Samstag', 'Am Sonntag'], 'Am Samstag', 2, 'Lesen Sie die E-Mail und wählen Sie die richtige Antwort.'),
  mc('goethe-a1-r2-2', 'READING', '2', 'Was soll Maria mitbringen?', 'Hallo Maria,\nich feiere am Samstag meinen Geburtstag. Die Party beginnt um 17 Uhr bei mir zu Hause. Bitte bring keine Getränke mit.\nLiebe Grüße\nJonas', ['Getränke', 'Nichts zu trinken', 'Einen Tisch'], 'Nichts zu trinken'),
  mc('goethe-a1-r3-1', 'READING', '3', 'Sie möchten heute Abend vegetarisch essen. Welche Information passt?', 'A: Stadtcafé – Kuchen und Kaffee bis 18 Uhr.\nB: Grüner Teller – vegetarische Küche, täglich bis 22 Uhr.\nC: Morgenbrot – Frühstück von 7 bis 11 Uhr.', ['A', 'B', 'C'], 'B', 2, 'Lesen Sie die Informationen und wählen Sie die passende Antwort.'),
  mc('goethe-a1-r3-2', 'READING', '3', 'Sie möchten um 8 Uhr frühstücken. Welche Information passt?', 'A: Stadtcafé – Kuchen und Kaffee bis 18 Uhr.\nB: Grüner Teller – vegetarische Küche, täglich bis 22 Uhr.\nC: Morgenbrot – Frühstück von 7 bis 11 Uhr.', ['A', 'B', 'C'], 'C'),
  mc('goethe-a1-h1-1', 'LISTENING', '1', 'Der Zug nach Köln fährt von Gleis fünf.', 'Achtung am Gleis drei. Der Regionalzug nach Köln fährt heute zehn Minuten später ab. Der Zug kommt um neun Uhr zwanzig.', ['Richtig', 'Falsch'], 'Falsch', 2, 'Hören Sie die Ansage und entscheiden Sie: Richtig oder Falsch.'),
  mc('goethe-a1-h1-2', 'LISTENING', '1', 'Der Zug kommt um 9:20 Uhr.', 'Achtung am Gleis drei. Der Regionalzug nach Köln fährt heute zehn Minuten später ab. Der Zug kommt um neun Uhr zwanzig.', ['Richtig', 'Falsch'], 'Richtig'),
  mc('goethe-a1-h2-1', 'LISTENING', '2', 'Was möchte die Kundin kaufen?', 'Guten Morgen. Ich hätte gern ein Kilo Äpfel und zwei Bananen. Haben Sie auch Erdbeeren? Nein? Dann nehme ich nur das Obst hier.', ['Äpfel und Bananen', 'Brot und Milch', 'Nur Erdbeeren'], 'Äpfel und Bananen', 2, 'Hören Sie das Gespräch und wählen Sie die richtige Antwort.'),
  mc('goethe-a1-h2-2', 'LISTENING', '2', 'Was gibt es nicht?', 'Guten Morgen. Ich hätte gern ein Kilo Äpfel und zwei Bananen. Haben Sie auch Erdbeeren? Nein? Dann nehme ich nur das Obst hier.', ['Äpfel', 'Bananen', 'Erdbeeren'], 'Erdbeeren'),
  mc('goethe-a1-h3-1', 'LISTENING', '3', 'Warum ruft Frau Roth an?', 'Guten Tag, Herr Bauer, hier ist Frau Roth aus der Arztpraxis. Ihr Termin morgen um elf Uhr muss leider ausfallen. Können Sie am Freitag um halb zehn kommen?', ['Sie bestätigt den Termin morgen.', 'Sie möchte einen neuen Termin vereinbaren.', 'Sie fragt nach einer Adresse.'], 'Sie möchte einen neuen Termin vereinbaren.', 2, 'Hören Sie die Nachricht und wählen Sie die richtige Antwort.'),
  mc('goethe-a1-h3-2', 'LISTENING', '3', 'Welchen neuen Termin schlägt Frau Roth vor?', 'Guten Tag, Herr Bauer, hier ist Frau Roth aus der Arztpraxis. Ihr Termin morgen um elf Uhr muss leider ausfallen. Können Sie am Freitag um halb zehn kommen?', ['Freitag um 9:30 Uhr', 'Freitag um 11 Uhr', 'Morgen um 9:30 Uhr'], 'Freitag um 9:30 Uhr'),
  {
    id: 'goethe-a1-w1-1', section: 'WRITING', part: '1', type: 'WRITING', points: 10,
    prompt: 'Füllen Sie die Anmeldung für einen Deutschkurs in ganzen Sätzen aus.',
    instructions: 'Schreiben Sie 35–50 Wörter. Nennen Sie Ihren Namen, Ihr Heimatland, Ihre Sprachen, Ihren gewünschten Kurstermin und warum Sie Deutsch lernen.',
    rubric: '10 Punkte: Inhalt 0–4, Verständlichkeit 0–3, Wortschatz und Grammatik 0–3.'
  },
  {
    id: 'goethe-a1-w2-1', section: 'WRITING', part: '2', type: 'WRITING', points: 12,
    prompt: 'Schreiben Sie eine kurze Nachricht an Ihren Freund Ben.',
    instructions: 'Sie kommen 30 Minuten später zum Treffen. Schreiben Sie 40–60 Wörter. Entschuldigen Sie sich, nennen Sie den Grund und schlagen Sie einen neuen Treffpunkt vor.',
    rubric: '12 Punkte: Aufgabenerfüllung 0–5, Textaufbau 0–3, Sprache 0–4.'
  },
  {
    id: 'goethe-a1-s1-1', section: 'SPEAKING', part: '1', type: 'SPEAKING', points: 8,
    prompt: 'Stellen Sie sich kurz vor.',
    instructions: 'Sprechen Sie über Name, Alter, Wohnort, Beruf oder Studium, Sprachen und Hobbys. Schreiben Sie für diesen Online-Mock eine kurze Transkription Ihrer Antwort.',
    rubric: '8 Punkte: Inhalt 0–3, Verständlichkeit 0–3, Aussprache/Sprachmittel 0–2.'
  },
  {
    id: 'goethe-a1-s2-1', section: 'SPEAKING', part: '2', type: 'SPEAKING', points: 8,
    prompt: 'Formulieren Sie eine Bitte zum Thema „im Kurs“ und reagieren Sie darauf.',
    instructions: 'Beispielthemen: Fenster öffnen, etwas wiederholen, einen Stift leihen. Schreiben Sie für diesen Online-Mock Ihre Bitte und eine passende Antwort.',
    rubric: '8 Punkte: Aufgabenbezug 0–3, Verständlichkeit 0–3, Sprachrichtigkeit 0–2.'
  }
];

const { data } = await request('/exams/teacher', {
  method: 'POST',
  body: JSON.stringify({
    title,
    description: 'Original DeutschWelt A1 practice exam inspired by the module structure of Goethe exams. It covers Lesen, Hören, Schreiben and Sprechen. This is not an official Goethe-Institut examination.',
    batchId: batch.id,
    format: 'GOETHE',
    level: 'A1',
    durationMinutes: 80,
    passPercent: 60,
    maxAttempts: 3,
    status: 'PUBLISHED',
    questions
  })
}, cookie);

console.log(JSON.stringify({ created: true, id: data.exam.id, title: data.exam.title, status: data.exam.status, batch: data.exam.batch.name, questions: questions.length }));
