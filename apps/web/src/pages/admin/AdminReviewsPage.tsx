import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { Button } from '../../components/ui/Button.js';

type Review = { id: string; examId?: string; title: string; student: string; teacher: string; submittedAt: string; batch?: string };
type Queue = { exams: Review[]; writing: Review[]; speaking: Review[] };

export function AdminReviewsPage() {
  const { language } = useLanguage();
  const de = language === 'de';
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    api.get<{ success: boolean; reviews: Queue }>('/admin/dashboard-reviews').then(result => {
      if (active) { if (!result.success) throw new Error('Review queue unavailable'); setQueue(result.reviews); }
    }).catch((cause: any) => { if (active) setError(cause.message || 'Could not load reviews.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  const groups = queue ? [
    { key: 'exams', title: de ? 'Prüfungen' : 'Mock exams', hint: de ? 'Im Admin-Prüfungsbereich bewerten.' : 'Open the exam and select Review to grade.', items: queue.exams },
    { key: 'writing', title: de ? 'Schreibaufgaben' : 'Writing assignments', hint: de ? 'Die zugewiesene Lehrkraft bewertet diese Arbeiten.' : 'The assigned teacher grades these submissions.', items: queue.writing },
    { key: 'speaking', title: de ? 'Sprechübungen' : 'Speaking practice', hint: de ? 'Die zugewiesene Lehrkraft bewertet diese Aufnahmen.' : 'The assigned teacher grades these recordings.', items: queue.speaking }
  ] : [];
  return <main className="mx-auto max-w-6xl space-y-5 pb-12">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="page-title text-3xl font-bold text-navy-950">{de ? 'Bewertungen offen' : 'Review queue'}</h1><p className="mt-1 text-sm text-slate-600">{de ? 'Eingereichte Arbeiten mit zuständiger Lehrkraft.' : 'Oldest pending submissions and the teacher responsible. Up to 30 per category are shown.'}</p></div><Button variant="outline" onClick={() => retry(value => value + 1)}>{de ? 'Aktualisieren' : 'Refresh'}</Button></div>
    {loading && <LoadingState title={de ? 'Bewertungen werden geladen' : 'Loading reviews'} compact />}
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">{error}</p>}
    {!loading && !error && groups.map(group => <section key={group.key} className="dw-card p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-navy-950">{group.title}</h2><span className="rounded-full bg-navy-900 px-2.5 py-1 text-xs font-bold text-white">{group.items.length}</span></div><p className="mt-1 text-xs text-slate-500">{group.hint}</p>
      {group.items.length ? <ul className="mt-4 divide-y divide-[#e5d8bf]">{group.items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><strong className="text-sm text-navy-950">{item.title}</strong><p className="text-xs text-slate-600">{item.student} · {de ? 'Lehrkraft' : 'Teacher'} {item.teacher}{item.batch ? ` · ${item.batch}` : ''} · {new Date(item.submittedAt).toLocaleString(language)}</p></div>{item.examId && <Link className="rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white" to={`/admin/exams?review=${encodeURIComponent(item.examId)}`}>{de ? 'Prüfung öffnen' : 'Open exam'}</Link>}</li>)}</ul> : <p className="mt-4 text-sm text-slate-500">{de ? 'Keine offenen Bewertungen.' : 'Nothing awaiting review.'}</p>}
    </section>)}
  </main>;
}
