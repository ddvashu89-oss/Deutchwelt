type Turn = { role: 'user' | 'model'; text: string };

export function normalizeTurns(raw: unknown, limit: number): Turn[] {
  if (!Array.isArray(raw)) return [];
  const turns = raw.slice(-limit)
    .filter((turn: any) => (turn?.role === 'user' || turn?.role === 'model') && typeof turn.text === 'string')
    .map((turn: any) => ({ role: turn.role as Turn['role'], text: turn.text.trim().slice(0, 700) }))
    .filter(turn => turn.text.length > 0);
  // A preset welcome message is UI text, not part of a model conversation.
  while (turns[0]?.role === 'model') turns.shift();
  return turns;
}

export function helpGuide(question: string, role: 'STUDENT' | 'TEACHER'): string {
  const q = question.toLowerCase();
  if (/batch|cohort|teacher|instructor|mentor|enroll|join|class me|student add/.test(q)) {
    return role === 'TEACHER'
      ? 'Open My Batches to see your assigned cohorts and student roster. To add an existing student, choose a batch, click Add Student, and enter their registered email. If a batch is missing, ask an admin to assign it to you.'
      : 'Open Live Classes to see your scheduled batch sessions and the teacher for each session. If your batch or teacher is missing, contact the academy with your registered email and expected batch name.';
  }
  if (/exam|mock|test|prüfung|pariksha/.test(q)) {
    return role === 'TEACHER'
      ? 'Open Exams in the teacher dashboard to create or review a batch exam. Check the batch, publication status, and opening dates before asking students to attempt it.'
      : 'Open Exams in your student dashboard. Select an available mock exam, read the instructions, then start it. If no exam appears, ask your teacher whether it is published for your batch.';
  }
  if (/assignment|homework|submission|submit|task|aufgabe/.test(q)) {
    return role === 'TEACHER'
      ? 'Open Assignments to create work for your batch, then open Submissions to review students’ answers and give feedback.'
      : 'Open Assignments in your dashboard, choose the assigned task, complete it, and submit before the deadline. Your teacher’s feedback appears with the submission.';
  }
  if (/schedule|live|meeting|class|attendance|time|calendar/.test(q)) {
    return role === 'TEACHER'
      ? 'Open Schedule to create or manage a live session for one of your assigned batches. Students see it in Live Classes.'
      : 'Open Live Classes to check the time, teacher, and Join class link. Check-in becomes available near the session start.';
  }
  if (/material|lecture|video|worksheet|file|download|content/.test(q)) {
    return role === 'TEACHER'
      ? 'Open Materials to upload lessons, worksheets, and announcements to a batch assigned to you.'
      : 'Open Materials to see videos, worksheets, and announcements for your active batch. If something is missing, ask your teacher which batch it was posted to.';
  }
  if (/password|login|sign.?in|account|payment|fee|error|not working|issue|problem/.test(q)) {
    return 'For account, payment, or technical problems, open Contact and send the academy your registered email, the page name, and the exact error message. Do not share your password or payment details.';
  }
  return role === 'TEACHER'
    ? 'I can guide you through Batches, Schedule, Assignments, Submissions, Materials, and Exams. Tell me which page or task you need help with. For an account issue, use Contact.'
    : 'I can guide you through Live Classes, Exams, Assignments, Materials, and your batch. Tell me which page or task you need help with. For an account issue, use Contact.';
}

export function tutorGuide(question: string): string {
  const q = question.toLowerCase();
  if (/weil|denn/.test(q)) return '„Weil“ introduces a subordinate clause, so the verb goes to the end: Ich lerne Deutsch, weil ich in Berlin arbeiten möchte. „Denn“ joins two main clauses, so normal word order stays: Ich lerne Deutsch, denn ich möchte in Berlin arbeiten. Try writing one sentence with each word.';
  if (/artikel|article|der die das|gender/.test(q)) return 'Learn a noun together with its article: der Tisch, die Lampe, das Buch. The article can change with the case: der Tisch → den Tisch (accusative). Write three nouns you use often, each with its article.';
  if (/akkusativ|dativ|case/.test(q)) return 'Ask what role the noun has. Accusative often answers „wen oder was?“: Ich sehe den Mann. Dative often answers „wem?“: Ich helfe dem Mann. Write a short sentence and mark the verb and noun.';
  if (/wortstellung|word order|verb position|sentence order/.test(q)) return 'In a German main clause, the conjugated verb is usually in position 2: Heute lerne ich Deutsch. In a subordinate clause with „weil“, it moves to the end: Ich lerne, weil ich eine Prüfung habe. Try changing „Ich lerne heute“ to start with „Heute“.';
  if (/perfekt|past tense|vergangenheit/.test(q)) return 'The spoken past often uses Perfekt: haben/sein + Partizip II. Examples: Ich habe gelernt. Ich bin gefahren. Use „sein“ for many movement or change-of-state verbs. What did you do yesterday? Write one sentence.';
  return 'I can guide you through common German topics while live AI practice is unavailable: weil/denn, articles, accusative/dative, word order, and Perfekt. Ask about one of these topics, or write a sentence for your teacher to review.';
}
