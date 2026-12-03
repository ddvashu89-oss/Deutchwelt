import React, { useEffect, useRef, useState } from 'react';

type Question = { id: string; section: string; part?: string; type: string; prompt: string; instructions?: string; passage?: string; audioUrl?: string; options?: string[]; points: number };
type Group = { key: string; part: string; indexes: number[] };

const names: Record<string, string> = { READING: 'Leseverstehen', LANGUAGE_USE: 'Sprachbausteine', WRITING: 'Schreiben', LISTENING: 'Hören', SPEAKING: 'Sprechen' };

export function TelcExamView({ exam, questions, sections, currentSectionIndex, secondsLeft, answers, onAnswer, onSection, onSubmit, submitting, saving, saved, error, timeExpired }: {
  exam: any; questions: Question[]; sections: Group[]; currentSectionIndex: number; secondsLeft: number;
  answers: Record<string, string>; onAnswer: (id: string, value: string) => void; onSection: (index: number) => void;
  onSubmit: () => void; submitting: boolean; saving: boolean; saved: boolean; error: string; timeExpired: boolean;
}) {
  const group = sections[currentSectionIndex];
  const items = group.indexes.map(index => questions[index]);
  const first = items[0];
  const title = `${names[group.key] || group.key}${group.key !== 'WRITING' ? ` ${group.part}` : ''}`;
  const answered = items.filter(item => String(answers[item.id] || '').trim()).length;
  const percent = Math.round(answered / items.length * 100);
  const points = items.reduce((sum, item) => sum + item.points, 0);
  const totalAnswered = questions.filter(item => String(answers[item.id] || '').trim()).length;
  const passages = [...new Set(items.map(item => item.passage).filter(Boolean))] as string[];
  const audio = items.find(item => item.audioUrl)?.audioUrl;
  const [playing, setPlaying] = useState(false);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => { window.speechSynthesis?.cancel(); utterance.current = null; setPlaying(false); audioRef.current?.pause(); }, [currentSectionIndex]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const play = () => {
    if (audioRef.current) { if (audioRef.current.paused) void audioRef.current.play(); else audioRef.current.pause(); return; }
    if (!passages.length || !('speechSynthesis' in window)) return;
    if (playing) { window.speechSynthesis.pause(); setPlaying(false); return; }
    if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPlaying(true); return; }
    const speech = new SpeechSynthesisUtterance(passages.join(' '));
    speech.lang = 'de-DE'; speech.rate = 0.9;
    speech.onend = () => setPlaying(false); speech.onerror = () => setPlaying(false);
    utterance.current = speech;
    window.speechSynthesis.speak(speech); setPlaying(true);
  };

  const time = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
  return <main className="telc-exam fixed inset-0 z-[80] overflow-y-auto pb-5 text-[#263443]">
    <div className="telc-top mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-white shadow-lg">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[#19a8e3] bg-[#173d70] text-xl font-black text-[#e4dc53]">DW</div>
      <nav aria-label="Exam parts" className="flex min-w-0 flex-1 gap-2 overflow-x-auto py-1">{sections.map((section, index) => {
        const label = names[section.key] || section.key;
        const sectionPoints = section.indexes.reduce((sum, questionIndex) => sum + questions[questionIndex].points, 0);
        return <button key={`${section.key}:${section.part}`} type="button" aria-current={index === currentSectionIndex ? 'step' : undefined} onClick={() => onSection(section.indexes[0])} className={`min-w-[126px] shrink-0 rounded-xl border px-3 py-2 text-center text-xs font-bold leading-tight ${index === currentSectionIndex ? 'border-white bg-white text-[#061f44] shadow-[inset_0_-3px_0_#1aa7e7]' : 'border-white/20 bg-white/15 text-white hover:bg-white/25'}`}>{label}{section.key !== 'WRITING' ? ` ${section.part}` : ''}<span className="block">({sectionPoints} Punkte)</span></button>;
      })}</nav>
      <div className="text-right text-xs text-white/75">Deutsch · {exam.level}<span className="block">Restzeit:</span></div>
      <span role="timer" className="font-mono text-xl font-bold tabular-nums">{time}</span>
      <button type="button" onClick={() => setConfirm(true)} disabled={submitting} className="rounded-xl bg-gradient-to-b from-[#31b9ee] to-[#0476b9] px-5 py-3 text-sm font-bold text-white">➤ SUBMIT</button>
      <button type="button" onClick={() => onSection(sections[Math.min(sections.length - 1, currentSectionIndex + 1)].indexes[0])} disabled={currentSectionIndex === sections.length - 1} className="rounded-xl bg-[#14679e] px-4 py-3 text-sm font-bold disabled:opacity-50">{currentSectionIndex + 1}/{sections.length} →</button>
    </div>
    <div className="telc-instruction mx-3 mt-3 flex flex-wrap items-center gap-3 rounded-2xl px-5 py-3 text-white"><strong className="text-sm">{title.toUpperCase()}</strong><span className="min-w-0 flex-1 rounded-lg bg-gradient-to-b from-[#e5e967] to-[#cfd94a] px-4 py-2 text-sm font-bold text-[#23344c]">{first.instructions || (group.key === 'LISTENING' ? 'Hören Sie und wählen Sie die richtige Antwort.' : 'Lesen Sie und wählen Sie die richtige Antwort.')}</span></div>
    <div className="mx-3 mt-3 min-h-[calc(100vh-175px)] rounded-2xl border border-[#d9d7cd] bg-[#fbfcfa] p-4 shadow-sm sm:p-6">
      {(error || timeExpired) && <p role="alert" className="mb-3 rounded-lg bg-amber-100 p-3 text-sm">{timeExpired ? 'Die Zeit ist abgelaufen. Ihre Antworten werden abgegeben.' : error}</p>}
      <div className="rounded-md border border-gray-100 bg-white p-3"><div className="h-5 rounded bg-[#e2e2e2]"><div className="h-full rounded bg-[#87a1d4] transition-all" style={{ width: `${percent}%` }} /></div><p className="mt-1 text-center text-xs text-gray-500">{answered} / {items.length} beantwortet · {saving ? 'Speichert…' : saved ? 'Gespeichert' : 'Nicht gespeichert'}</p></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)]">
        <section className="telc-panel min-h-[460px] overflow-y-auto rounded-xl border border-[#ccd5de] bg-white p-4 shadow-md lg:max-h-[calc(100vh-310px)] sm:p-6">
          {group.key === 'LISTENING' ? <div className="rounded-lg bg-[#eef0f2] p-5"><p className="mb-3 text-center font-bold text-[#be4d15]">🔊 Hören Sie die Aufnahme.</p>{audio ? <audio ref={audioRef} controls src={audio} className="w-full" /> : <button type="button" onClick={play} className="w-full rounded-lg bg-white px-4 py-3 text-left font-semibold text-[#061f44]">{playing ? '⏸ Pause' : '▶ Aufnahme abspielen'} · Browserstimme</button>}</div> : group.key === 'WRITING' ? <div className="rounded-xl border border-gray-200 bg-[#fafafa]"><h2 className="rounded-t-xl bg-[#061f44] px-5 py-4 font-bold text-white">Aufgabe</h2><div className="space-y-4 p-5 text-base leading-relaxed"><p className="font-semibold">{first.prompt}</p>{first.passage && <div className="whitespace-pre-wrap rounded-xl bg-white p-5 shadow-sm">{first.passage}</div>}{first.instructions && <p className="whitespace-pre-wrap">{first.instructions}</p>}</div></div> : <div className="space-y-4">{passages.length ? passages.map((passage, index) => <article key={index} className="whitespace-pre-wrap rounded-xl border border-gray-100 bg-[#fdfcf7] p-5 text-base leading-8 sm:text-lg">{passage}</article>) : items.map((item, index) => <article key={item.id} className="rounded-xl border border-gray-200 p-5"><span className="font-bold">{index + 1}.</span> {item.prompt}</article>)}</div>}
        </section>
        <section className="telc-panel max-h-[calc(100vh-310px)] min-h-[460px] space-y-3 overflow-y-auto rounded-xl bg-[#e7ebef] p-3 shadow-inner sm:p-4">
          {items.map((item, index) => <article key={item.id} className={group.key === 'WRITING' ? 'rounded-xl bg-white p-4' : 'rounded-lg border border-[#547ac3] bg-gradient-to-b from-[#91aadb] to-[#6e8ac7] p-4 text-[#1b304d] shadow-sm'}>
            {group.key !== 'WRITING' && <h2 className="mb-3 font-bold">{index + 1}. {item.prompt}</h2>}
            {item.type === 'MULTIPLE_CHOICE' ? <div role="radiogroup" aria-label={item.prompt} className="space-y-2">{(item.options || []).map((option, optionIndex) => <label key={optionIndex} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/20"><input type="radio" name={item.id} checked={answers[item.id] === option} onChange={() => onAnswer(item.id, option)} className="h-5 w-5 accent-[#061f44]"/><span className="text-sm sm:text-base">{String.fromCharCode(97 + optionIndex)}) {option}</span></label>)}</div> : <div><div className="mb-3 flex flex-wrap gap-2">{['ä','ö','ü','Ä','Ö','Ü','ß'].map(char => <button type="button" key={char} onClick={() => onAnswer(item.id, (answers[item.id] || '') + char)} className="rounded-full bg-[#244267] px-3 py-2 font-bold text-white">{char}</button>)}</div><textarea aria-label={item.prompt} value={answers[item.id] || ''} onChange={event => onAnswer(item.id, event.target.value)} maxLength={12000} rows={item.type === 'WRITING' ? 18 : 4} className="w-full rounded-xl border border-gray-200 bg-white p-4 text-base leading-relaxed outline-none focus:border-[#1499da]"/><p className="text-right text-xs text-gray-500">{(answers[item.id] || '').trim().split(/\s+/).filter(Boolean).length} Wörter</p></div>}
          </article>)}
        </section>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-gray-500"><span>{totalAnswered}/{questions.length} beantwortet · {points} Punkte in diesem Teil</span><button type="button" onClick={() => onSection(sections[Math.min(sections.length - 1, currentSectionIndex + 1)].indexes[0])} disabled={currentSectionIndex === sections.length - 1} className="rounded-lg bg-[#061f44] px-4 py-2 font-bold text-white disabled:opacity-40">Weiter →</button></div>
    </div>
    {confirm && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4"><div role="dialog" aria-modal="true" aria-labelledby="telc-submit-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"><h2 id="telc-submit-title" className="text-xl font-bold">Prüfung abgeben?</h2><p className="mt-2 text-sm">{questions.length - totalAnswered} Aufgaben sind noch unbeantwortet.</p><div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setConfirm(false)} className="rounded-lg border px-4 py-2">Weiterarbeiten</button><button type="button" onClick={onSubmit} disabled={submitting} className="rounded-lg bg-[#0476b9] px-4 py-2 font-bold text-white">Abgeben</button></div></div></div>}
  </main>;
}
