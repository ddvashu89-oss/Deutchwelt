import 'dotenv/config';

const baseUrl = process.env.EXAM_PUBLISH_BASE_URL || 'https://deutchwelt.vercel.app/api/v1';
const email = process.env.SEED_TEACHER_EMAIL;
const password = process.env.SEED_TEACHER_PASSWORD;
const title = 'DeutschWelt A1 telc-Style Full Practice Exam';

if (!email || !password) throw new Error('SEED_TEACHER_EMAIL and SEED_TEACHER_PASSWORD are required.');

async function request(path, options = {}, cookie = '') {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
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
  mc('telc-a1-r1-1', 'READING', '1', 'Wann beginnt der Deutschkurs?', 'DEUTSCHKURS A1\nMontag und Mittwoch\n18:00–19:30 Uhr\nRaum 204\nStart: 12. Januar', ['Am Montag um 18 Uhr', 'Am Mittwoch um 19:30 Uhr', 'Am 12. Januar um 18 Uhr'], 'Am 12. Januar um 18 Uhr', 2, 'Lesen Sie die Information und wählen Sie die richtige Antwort.'),
  mc('telc-a1-r1-2', 'READING', '1', 'Wo findet der Kurs statt?', 'DEUTSCHKURS A1\nMontag und Mittwoch\n18:00–19:30 Uhr\nRaum 204\nStart: 12. Januar', ['Im Raum 204', 'Im Raum 12', 'Online'], 'Im Raum 204'),
  mc('telc-a1-r2-1', 'READING', '2', 'Warum schreibt Nina?', 'Hallo Karim,\nich bin heute krank und komme nicht zum Kurs. Kannst du mir bitte die Hausaufgaben schicken? Morgen bin ich wieder da.\nViele Grüße\nNina', ['Sie möchte den Kurs wechseln.', 'Sie braucht die Hausaufgaben.', 'Sie lädt Karim ein.'], 'Sie braucht die Hausaufgaben.', 2, 'Lesen Sie die E-Mail und wählen Sie die richtige Antwort.'),
  mc('telc-a1-r2-2', 'READING', '2', 'Wann kommt Nina wieder?', 'Hallo Karim,\nich bin heute krank und komme nicht zum Kurs. Kannst du mir bitte die Hausaufgaben schicken? Morgen bin ich wieder da.\nViele Grüße\nNina', ['Heute', 'Morgen', 'Nächste Woche'], 'Morgen'),
  mc('telc-a1-r3-1', 'READING', '3', 'Welche Anzeige passt? Sie suchen ein Zimmer nahe der U-Bahn und können höchstens 450 Euro zahlen.', 'A: Möbliertes Zimmer, 420 € warm, 3 Minuten zur U-Bahn.\nB: Große Wohnung, 900 € kalt, Bus in 15 Minuten.\nC: Zimmer auf dem Land, 350 €, eigenes Auto nötig.', ['Anzeige A', 'Anzeige B', 'Anzeige C'], 'Anzeige A', 2, 'Lesen Sie die Situation und die Anzeigen.'),
  mc('telc-a1-r3-2', 'READING', '3', 'Welche Anzeige passt? Sie möchten ruhig wohnen und haben ein Auto.', 'A: Möbliertes Zimmer, 420 € warm, 3 Minuten zur U-Bahn.\nB: Große Wohnung, 900 € kalt, Bus in 15 Minuten.\nC: Zimmer auf dem Land, 350 €, eigenes Auto nötig.', ['Anzeige A', 'Anzeige B', 'Anzeige C'], 'Anzeige C'),
  mc('telc-a1-lu1-1', 'LANGUAGE_USE', '1', 'Ich ___ aus Indien.', '', ['komme', 'kommst', 'kommt'], 'komme', 2, 'Wählen Sie die richtige Form.'),
  mc('telc-a1-lu1-2', 'LANGUAGE_USE', '1', 'Wir ___ heute Deutsch.', '', ['lernt', 'lernen', 'lerne'], 'lernen'),
  mc('telc-a1-lu1-3', 'LANGUAGE_USE', '1', 'Das ist ___ Lehrerin.', '', ['mein', 'meine', 'meinen'], 'meine'),
  mc('telc-a1-lu2-1', 'LANGUAGE_USE', '2', 'Guten Tag. Ich möchte einen Termin ___.', '', ['machen', 'kochen', 'fahren'], 'machen', 2, 'Wählen Sie das passende Wort.'),
  mc('telc-a1-lu2-2', 'LANGUAGE_USE', '2', 'Der Zug fährt um 8 Uhr ___.', '', ['an', 'ab', 'ein'], 'ab'),
  mc('telc-a1-lu2-3', 'LANGUAGE_USE', '2', 'Im Supermarkt kaufe ich Brot und ___.', '', ['Milch', 'Tisch', 'Schule'], 'Milch'),
  {
    id: 'telc-a1-w1-1', section: 'WRITING', part: '1', type: 'WRITING', points: 12,
    prompt: 'Schreiben Sie eine E-Mail an Ihre Kursleiterin Frau Berger.',
    instructions: 'Sie können morgen nicht zum Unterricht kommen. Schreiben Sie 60–80 Wörter. Schreiben Sie etwas zu allen drei Punkten:\n• Warum können Sie nicht kommen?\n• Fragen Sie nach den Hausaufgaben.\n• Sagen Sie, wann Sie wiederkommen.',
    rubric: '12 Punkte: Aufgabenerfüllung 0–5, Verständlichkeit und Aufbau 0–3, Wortschatz und Grammatik 0–4.'
  },
  mc('telc-a1-h1-1', 'LISTENING', '1', 'Der Termin ist am Dienstag.', 'Guten Tag, Frau Klein. Ihr Termin ist nicht am Dienstag, sondern am Donnerstag um zehn Uhr. Bitte kommen Sie zehn Minuten früher.', ['Richtig', 'Falsch'], 'Falsch', 2, 'Hören Sie die Ansage und entscheiden Sie: Richtig oder Falsch.'),
  mc('telc-a1-h1-2', 'LISTENING', '1', 'Frau Klein soll vor zehn Uhr da sein.', 'Guten Tag, Frau Klein. Ihr Termin ist nicht am Dienstag, sondern am Donnerstag um zehn Uhr. Bitte kommen Sie zehn Minuten früher.', ['Richtig', 'Falsch'], 'Richtig'),
  mc('telc-a1-h2-1', 'LISTENING', '2', 'Wo treffen sich Lea und Omar?', 'Hallo Omar, hier ist Lea. Treffen wir uns heute nicht am Bahnhof, sondern vor dem Café am Marktplatz. Ich bin um Viertel nach sechs da.', ['Am Bahnhof', 'Vor dem Café', 'In der Schule'], 'Vor dem Café', 2, 'Hören Sie die Nachricht und wählen Sie die richtige Antwort.'),
  mc('telc-a1-h2-2', 'LISTENING', '2', 'Wann ist Lea da?', 'Hallo Omar, hier ist Lea. Treffen wir uns heute nicht am Bahnhof, sondern vor dem Café am Marktplatz. Ich bin um Viertel nach sechs da.', ['17:45 Uhr', '18:15 Uhr', '18:30 Uhr'], '18:15 Uhr'),
  mc('telc-a1-h3-1', 'LISTENING', '3', 'Warum fährt der Bus heute nicht bis zum Hauptbahnhof?', 'Achtung, Fahrgäste der Linie zwölf. Wegen einer Baustelle endet dieser Bus heute am Rathaus. Zum Hauptbahnhof nehmen Sie bitte die U-Bahn-Linie zwei.', ['Wegen einer Baustelle', 'Wegen des Wetters', 'Wegen eines Unfalls'], 'Wegen einer Baustelle', 2, 'Hören Sie die öffentliche Ansage.'),
  mc('telc-a1-h3-2', 'LISTENING', '3', 'Wie kommen die Fahrgäste zum Hauptbahnhof?', 'Achtung, Fahrgäste der Linie zwölf. Wegen einer Baustelle endet dieser Bus heute am Rathaus. Zum Hauptbahnhof nehmen Sie bitte die U-Bahn-Linie zwei.', ['Mit der U-Bahn-Linie zwei', 'Mit dem Bus zwölf', 'Zu Fuß'], 'Mit der U-Bahn-Linie zwei')
];

const { data } = await request('/exams/teacher', {
  method: 'POST',
  body: JSON.stringify({
    title,
    description: 'Original DeutschWelt A1 practice exam inspired by the structure of telc exams. Nine parts cover Lesen, Sprachbausteine, Schreiben and Hören. This is not an official telc examination.',
    batchId: batch.id,
    format: 'TELC',
    level: 'A1',
    durationMinutes: 90,
    passPercent: 60,
    maxAttempts: 3,
    status: 'PUBLISHED',
    questions
  })
}, cookie);

console.log(JSON.stringify({ created: true, id: data.exam.id, title: data.exam.title, status: data.exam.status, batch: data.exam.batch.name, questions: questions.length }));
