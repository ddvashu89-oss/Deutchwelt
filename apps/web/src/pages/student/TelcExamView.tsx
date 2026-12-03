import React, { useEffect, useRef, useState } from 'react';

type Question = { id: string; section: string; part?: string; type: string; prompt: string; instructions?: string; passage?: string; audioUrl?: string; options?: string[]; points: number };
type Group = { key: string; part: string; indexes: number[] };

const names: Record<string, string> = { READING: 'Leseverstehen', LANGUAGE_USE: 'Sprachbausteine', WRITING: 'Schreiben', LISTENING: 'Hören', SPEAKING: 'Sprechen' };
const sectionTitles: Record<string, string> = {
  'READING:1': 'Globalverstehen', 'READING:2': 'Detailverstehen', 'READING:3': 'Selektives Verstehen',
  'WRITING:1': 'Brief'
};
const defaultInstructions: Record<string, string> = {
  'READING:1': 'Lesen Sie die Überschriften und die Texte. Finden Sie für jeden Text die passende Überschrift. Sie können jede Überschrift nur einmal benutzen.',
  'READING:2': 'Lesen Sie den Text und die Aufgaben. Welche Lösung (a, b oder c) ist jeweils richtig?',
  'READING:3': 'Lesen Sie die Situationen und die Anzeigen. Finden Sie für jede Situation die passende Anzeige.',
  'LANGUAGE_USE:1': 'Lesen Sie den folgenden Text und entscheiden Sie, welches Wort (a, b oder c) in jede Lücke passt.',
  'LANGUAGE_USE:2': 'Lesen Sie den folgenden Text und wählen Sie für jede Lücke die passende Lösung.',
  'WRITING:1': 'Schreiben Sie einen Brief zu der folgenden Situation. Schreiben Sie mindestens 160 Wörter.',
  'LISTENING:1': 'Hören Sie und kreuzen Sie an: Richtig oder Falsch?',
  'LISTENING:2': 'Hören Sie und kreuzen Sie an: Richtig oder Falsch?',
  'LISTENING:3': 'Hören Sie und wählen Sie die richtige Antwort.'
};
const optionLetter = (option: string, index: number) => option.match(/^([A-LX])(?:[.:s–-]|$)/i)?.[1]?.toUpperCase() || String.fromCharCode(65 + index);
const cleanOption = (option: string) => option.replace(/^[A-LX][.:s–-]+/i, '').trim();
const isTrueFalse = (items: Question[]) => items.every(item => item.options?.length === 2 && item.options.some(value => /^richtig$/i.test(value)) && item.options.some(value => /^falsch$/i.test(value)));

export function TelcExamView({ exam, questions, sections, currentSectionIndex, secondsLeft, answers, onAnswer, onSection, onSubmit, onBack, submitting, saving, saved, error, timeExpired }: {
  exam: any; questions: Question[]; sections: Group[]; currentSectionIndex: number; secondsLeft: number;
  answers: Record<string, string>; onAnswer: (id: string, value: string) => void; onSection: (index: number) => void;
  onSubmit: () => void; onBack: () => void; submitting: boolean; saving: boolean; saved: boolean; error: string; timeExpired: boolean;
}) {
  const group = sections[currentSectionIndex];
  const items = group.indexes.map(index => questions[index]);
  const first = items[0];
  const key = `${group.key}:${group.part || '1'}`;
  const title = `${names[group.key] || group.key}${group.key !== 'WRITING' ? `, TEIL ${group.part || '1'}` : ''}${sectionTitles[key] ? ` (${sectionTitles[key]})` : ''}`;
  const answered = items.filter(item => String(answers[item.id] || '').trim()).length;
  const percent = Math.round(answered / items.length * 100);
  const totalAnswered = questions.filter(item => String(answers[item.id] || '').trim()).length;
  const passages = [...new Set(items.map(item => item.passage).filter(Boolean))] as string[];
  const audio = items.find(item => item.audioUrl)?.audioUrl;
  const [playing, setPlaying] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => { window.speechSynthesis?.cancel(); setPlaying(false); audioRef.current?.pause(); scrollRef.current?.scrollTo({ top: 0 }); }, [currentSectionIndex]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const play = () => {
    if (audioRef.current) { if (audioRef.current.paused) void audioRef.current.play(); else audioRef.current.pause(); return; }
    if (!passages.length || !('speechSynthesis' in window)) return;
    if (playing) { window.speechSynthesis.pause(); setPlaying(false); return; }
    if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true); return; }
    const speech = new SpeechSynthesisUtterance(passages.join(' '));
    speech.lang = 'de-DE'; speech.rate = 0.9;
    speech.onend = () => setPlaying(false); speech.onerror = () => setPlaying(false);
    window.speechSynthesis.speak(speech); setPlaying(true);
  };

  const next = () => onSection(sections[Math.min(sections.length - 1, currentSectionIndex + 1)].indexes[0]);
  const time = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
  const choices = first.options || [];
  const headingMatch = key === 'READING:1' && items.length > 1 && items.every(item => JSON.stringify(item.options) === JSON.stringify(choices));
  const advertisementMatch = key === 'READING:3' && items.length > 1 && items.every(item => JSON.stringify(item.options) === JSON.stringify(choices));
  const listeningTable = group.key === 'LISTENING' && isTrueFalse(items);
  const writing = group.key === 'WRITING';
  const shortInput = (item: Question) => <div className="telc-writing-input">
    <div className="telc-charbar"><span>Sonderzeichen:</span>{['ä','ö','ü','Ä','Ö','Ü','ß'].map(char => <button type="button" key={char} onClick={() => onAnswer(item.id, (answers[item.id] || '') + char)}>{char}</button>)}<span className="ml-auto">Wörter: <strong>{(answers[item.id] || '').trim().split(/\s+/).filter(Boolean).length}</strong></span></div>
    <textarea aria-label={item.prompt} value={answers[item.id] || ''} onChange={event => onAnswer(item.id, event.target.value)} maxLength={12000} placeholder={item.type === 'WRITING' ? 'Liebe/Lieber ...,\n\nvielen Dank für Ihre E-Mail...\n\nMit freundlichen Grüßen' : ''} />
  </div>;
  const radioChoices = (item: Question, index: number, compact = false) => <div role="radiogroup" aria-label={item.prompt} className={compact ? 'telc-choice-row' : 'telc-choice-list'}>{(item.options || []).map((option, optionIndex) => <label key={optionIndex} className={compact ? 'telc-pill' : 'telc-radio'}><input type="radio" name={item.id} checked={answers[item.id] === option} onChange={() => onAnswer(item.id, option)} /><span>{compact ? optionLetter(option, optionIndex) : `${String.fromCharCode(97 + optionIndex)}) ${option}`}</span></label>)}</div>;
  const passageText = (passage: string) => <p className="whitespace-pre-wrap">{passage}</p>;

  return <main ref={scrollRef} className="telc-exam fixed inset-0 z-[80] overflow-y-auto text-[#293544]">
    <header className="telc-topbar">
      <div className="telc-logo"><img src="/brand-mark.png" alt="Deutsch Welts" /></div>
      <nav aria-label="Prüfungsteile" className="telc-tabs">{sections.map((section, index) => {
        const score = section.indexes.reduce((sum, questionIndex) => sum + questions[questionIndex].points, 0);
        const label = names[section.key] || section.key;
        return <button key={index} type="button" aria-current={index === currentSectionIndex ? 'step' : undefined} onClick={() => onSection(section.indexes[0])} className={index === currentSectionIndex ? 'active' : ''}>{label}{section.key !== 'WRITING' ? ` ${section.part || '1'}` : ''}<span>({score} Punkte)</span></button>;
      })}</nav>
      <div className="telc-exam-meta">Deutsch - {exam.level}<span>Restzeit:</span></div>
      <span role="timer" aria-label={`Restzeit: ${time}`} className="telc-timer">{time}</span>
      <button type="button" className="telc-submit" disabled={submitting} onClick={() => setConfirm(true)}>➤ SUBMIT</button>
      <button type="button" className="telc-step" onClick={next} disabled={currentSectionIndex === sections.length - 1}>↢ {currentSectionIndex + 1}/{sections.length}</button>
      <button type="button" className="telc-back" onClick={onBack}>BACK</button>
    </header>

    <div className="telc-instruction"><strong>{title}</strong><span>{first.instructions || defaultInstructions[key] || 'Lesen Sie und wählen Sie die richtige Antwort.'}</span></div>
    <div className="telc-sheet">
      {(error || timeExpired) && <p role="alert" className="telc-alert">{timeExpired ? 'Die Zeit ist abgelaufen. Ihre Antworten werden abgegeben.' : error}</p>}
      {!writing && <div className="telc-progress"><div className="telc-progress-track"><div style={{ width: `${percent}%` }} /><strong>{percent}%</strong></div><p>{answered} / {items.length} answered</p></div>}
      {group.key === 'LISTENING' && <div className="telc-audio"><strong>🔊 Diese Hörübung ist eine Übungsprüfung.</strong>{audio ? <audio ref={audioRef} controls src={audio} className="w-full" /> : <button type="button" onClick={play}>{playing ? '⏸ Pause' : '▶ Aufnahme abspielen'} · Browserstimme</button>}</div>}
      {listeningTable ? <table className="telc-true-false"><thead><tr><th>#</th><th>Aussage</th><th>R</th><th>F</th></tr></thead><tbody>{items.map((item, index) => <tr key={item.id}><td>{index + 1}</td><td>{item.prompt}</td>{['Richtig','Falsch'].map(label => { const value = item.options!.find(option => new RegExp(`^${label}$`, 'i').test(option))!; return <td key={label}><label aria-label={`${item.prompt}: ${label}`} className={answers[item.id] === value ? 'selected' : ''}><input type="radio" name={item.id} checked={answers[item.id] === value} onChange={() => onAnswer(item.id, value)} />{label[0]}</label></td>; })}</tr>)}</tbody></table> :
      <div className={writing ? 'telc-writing-grid' : 'telc-columns'}>
        <section className="telc-left-pane">
          {writing ? <div className="telc-writing-task"><h2>Aufgabe</h2><div><p className="font-semibold">{first.prompt}</p>{first.passage && <blockquote>{passageText(first.passage)}</blockquote>}{first.instructions && <p className="whitespace-pre-wrap">{first.instructions}</p>}</div></div> :
          headingMatch ? items.map((item, index) => <article key={item.id} className="telc-reading-item"><div className="telc-reading-item-head"><b>{index + 1}</b><span>TEXT</span><select aria-label={`Überschrift für Text ${index + 1}`} value={answers[item.id] || ''} onChange={event => onAnswer(item.id, event.target.value)}><option value="">Überschrift wählen</option>{choices.map((option, choiceIndex) => <option key={choiceIndex} value={option} disabled={items.some(other => other.id !== item.id && answers[other.id] === option)}>{optionLetter(option, choiceIndex)} · {cleanOption(option)}</option>)}</select></div><div className="telc-reading-copy">{item.passage || item.prompt}</div></article>) :
          advertisementMatch ? <div><h2 className="mb-3 font-bold">Anzeigen A – {optionLetter(choices[choices.length - 1], choices.length - 1)}</h2><div className="telc-ad-grid">{(passages[0] || '').split(/\n(?=[A-L][.:]\s*)/).map((ad, index) => <article key={index}><b>{ad.match(/^([A-L])/)?.[1] || String.fromCharCode(65 + index)}</b><p>{ad.replace(/^[A-L][.:]\s*/, '')}</p></article>)}</div></div> :
          <div className="telc-passage">{passages.length ? passages.map((passage, index) => <article key={index}>{passageText(passage)}</article>) : items.map((item, index) => <article key={item.id}>{index + 1}. {item.prompt}</article>)}</div>}
        </section>
        <section className="telc-right-pane">
          {writing ? items.map(item => <div key={item.id}>{shortInput(item)}</div>) :
          headingMatch ? <div className="telc-headings"><h2>ÜBERSCHRIFTEN</h2>{choices.map((option, index) => <div key={index}><b>{optionLetter(option, index)}</b><span>{cleanOption(option)}</span></div>)}</div> :
          <div className="telc-answer-stack">{advertisementMatch && <h2>Situationen</h2>}{items.map((item, index) => <article key={item.id} className="telc-answer-card"><h3>{index + 1}. {item.prompt}</h3>{item.type === 'MULTIPLE_CHOICE' ? radioChoices(item, index, advertisementMatch) : shortInput(item)}</article>)}</div>}
        </section>
      </div>}
      <div className="telc-footer"><span>{totalAnswered}/{questions.length} beantwortet · {saving ? 'Speichert…' : saved ? 'Gespeichert' : 'Nicht gespeichert'}</span><button type="button" disabled={currentSectionIndex === sections.length - 1} onClick={next}>Weiter →</button></div>
    </div>
    {confirm && <div className="telc-modal-backdrop"><div role="dialog" aria-modal="true" aria-labelledby="telc-submit-title" className="telc-modal"><h2 id="telc-submit-title">Prüfung abgeben?</h2><p>{questions.length - totalAnswered} Aufgaben sind noch unbeantwortet.</p><div><button type="button" onClick={() => setConfirm(false)}>Weiterarbeiten</button><button type="button" onClick={onSubmit} disabled={submitting}>Abgeben</button></div></div></div>}
  </main>;
}
