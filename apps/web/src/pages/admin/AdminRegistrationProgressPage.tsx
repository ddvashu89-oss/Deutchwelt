import React, { useEffect, useMemo, useState } from 'react';
import { Mail, RefreshCw, Search, UserRound } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { Button } from '../../components/ui/Button.js';
import { LoadingState } from '../../components/ui/LoadingState.js';

type RegistrationProgress = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  accountCreatedAt: string;
  lastSavedAt: string;
  registrationStatus: 'ONBOARDING' | 'REJECTED';
  stage: 'ACCOUNT_CREATED' | 'DETAILS_STARTED' | 'CHANGES_REQUESTED';
  currentLevel: string;
  learningGoal: string | null;
  reviewNote: string | null;
};

export function AdminRegistrationProgressPage() {
  const { language } = useLanguage();
  const de = language === 'de';
  const [students, setStudents] = useState<RegistrationProgress[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'ONBOARDING' | 'REJECTED'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get<{ success: boolean; students: RegistrationProgress[] }>('/admin/registration-progress')
      .then(result => {
        if (active) setStudents(result.students || []);
      })
      .catch((cause: any) => {
        if (active) setError(cause.message || 'Could not load incomplete registrations.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);

  const visible = useMemo(() => students.filter(student => {
    const matchesStatus = filter === 'all' || student.registrationStatus === filter;
    const term = search.trim().toLocaleLowerCase();
    return matchesStatus && (!term || `${student.name} ${student.email} ${student.phone || ''}`.toLocaleLowerCase().includes(term));
  }), [students, search, filter]);
  const onboardingCount = students.filter(student => student.registrationStatus === 'ONBOARDING').length;
  const rejectedCount = students.filter(student => student.registrationStatus === 'REJECTED').length;
  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(language);
  };
  const stageLabel = (stage: RegistrationProgress['stage']) => {
    if (stage === 'CHANGES_REQUESTED') return de ? 'Änderungen angefordert' : 'Changes requested';
    if (stage === 'DETAILS_STARTED') return de ? 'Angaben begonnen' : 'Details started';
    return de ? 'Konto erstellt' : 'Account created';
  };

  return <main className="mx-auto max-w-7xl space-y-5 pb-12">
    <header className="dw-dark-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
      <div className="relative z-10">
        <span className="text-xs font-bold uppercase tracking-[.18em] text-[#e5b751]">{de ? 'Aufnahmeprozess' : 'Student journey'}</span>
        <h1 className="mt-2 font-heading text-3xl font-extrabold text-white">{de ? 'Unvollständige Anmeldungen' : 'Incomplete registrations'}</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/70">{de ? 'Konten, die erstellt wurden, aber noch nicht zur Prüfung eingereicht sind. Entwürfe werden automatisch gespeichert.' : 'Students who created an account but have not completed their registration. Their form details save automatically.'}</p>
      </div>
      <Button type="button" variant="outline" onClick={() => refresh(value => value + 1)} className="relative z-10"><RefreshCw className="mr-2 h-4 w-4" />{de ? 'Aktualisieren' : 'Refresh'}</Button>
    </header>

    <section aria-label={de ? 'Anmeldungsstatus' : 'Registration status'} className="grid gap-3 sm:grid-cols-3">
      <div className="dw-card p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{de ? 'Gesamt' : 'Incomplete'}</p><p className="mt-2 text-3xl font-extrabold text-navy-950">{students.length}</p></div>
      <div className="dw-card p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{de ? 'Nicht eingereicht' : 'Not submitted'}</p><p className="mt-2 text-3xl font-extrabold text-navy-950">{onboardingCount}</p></div>
      <div className="dw-card p-5"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{de ? 'Änderungen angefordert' : 'Changes requested'}</p><p className="mt-2 text-3xl font-extrabold text-navy-950">{rejectedCount}</p></div>
    </section>

    <section className="dw-card p-4 sm:p-5">
      <div className="flex flex-wrap gap-3">
        <label className="relative min-w-[15rem] flex-1"><span className="sr-only">{de ? 'Studierende suchen' : 'Search students'}</span><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder={de ? 'Name, E-Mail oder Telefon suchen' : 'Search name, email or phone'} className="h-10 w-full rounded-xl border border-[#e5d8bf] bg-white pl-10 pr-3 text-sm text-navy-950 focus:border-[#b8862d] focus:outline-none" /></label>
        <label className="sr-only" htmlFor="registration-status-filter">{de ? 'Status' : 'Status'}</label>
        <select id="registration-status-filter" value={filter} onChange={event => setFilter(event.target.value as typeof filter)} className="h-10 rounded-xl border border-[#e5d8bf] bg-white px-3 text-sm text-navy-950">
          <option value="all">{de ? 'Alle Status' : 'All statuses'}</option>
          <option value="ONBOARDING">{de ? 'Nicht eingereicht' : 'Not submitted'}</option>
          <option value="REJECTED">{de ? 'Änderungen angefordert' : 'Changes requested'}</option>
        </select>
      </div>
      {loading && <div className="mt-5"><LoadingState title={de ? 'Anmeldungen werden geladen' : 'Loading registrations'} compact /></div>}
      {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {!loading && !error && visible.length === 0 && <div className="py-12 text-center"><UserRound className="mx-auto h-8 w-8 text-[#b8862d]" /><p className="mt-3 text-sm text-slate-600">{students.length === 0 ? (de ? 'Keine unvollständigen Anmeldungen.' : 'No incomplete registrations right now.') : (de ? 'Keine passenden Studierenden.' : 'No students match your search.')}</p></div>}
      {!loading && !error && visible.length > 0 && <ul className="mt-5 divide-y divide-[#e5d8bf]">
        {visible.map(student => <li key={student.id} className="grid gap-4 py-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-bold text-navy-950">{student.name}</h2><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${student.registrationStatus === 'REJECTED' ? 'bg-amber-100 text-amber-900' : 'bg-[#edf3f7] text-navy-900'}`}>{stageLabel(student.stage)}</span></div><p className="mt-1 break-all text-sm text-slate-600">{student.email}{student.phone ? ` · ${student.phone}` : ''}</p><p className="mt-2 text-xs text-slate-500">{de ? 'Konto erstellt' : 'Account created'}: {formatDate(student.accountCreatedAt)} · {de ? 'Zuletzt gespeichert' : 'Last saved'}: {formatDate(student.lastSavedAt)}</p></div>
          <div className="min-w-0 text-sm text-slate-600"><p><span className="font-semibold text-navy-950">{de ? 'Niveau' : 'Level'}:</span> {student.currentLevel}</p><p className="mt-1 break-words"><span className="font-semibold text-navy-950">{de ? 'Lernziel' : 'Learning goal'}:</span> {student.learningGoal || (de ? 'Noch nicht angegeben' : 'Not entered yet')}</p>{student.reviewNote && <p className="mt-1 break-words text-amber-900"><span className="font-semibold">{de ? 'Admin-Hinweis' : 'Admin note'}:</span> {student.reviewNote}</p>}</div>
          <a href={`mailto:${student.email}`} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#d7c49f] px-4 text-sm font-bold text-navy-950 hover:bg-[#f7f2e8]"><Mail className="h-4 w-4" />{de ? 'E-Mail senden' : 'Email student'}</a>
        </li>)}
      </ul>}
    </section>
  </main>;
}
