import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { ArrowRight, Award, CalendarCheck, CheckCircle2, ClipboardList, Clock3, FileUp, Mic, PenTool, Plus, TrendingUp, Users, Video } from 'lucide-react';

export function TeacherDashboard() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const response: any = await api.get('/teacher/dashboard');
      if (!response?.success) throw new Error('Dashboard unavailable');
      setData(response.stats);
    } catch (requestError: any) { setError(requestError?.message || 'Could not load the teacher dashboard.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  if (loading) return <div className="space-y-4" aria-busy="true"><LoadingState title={language === 'de' ? 'Klassenraum wird geladen' : 'Loading your classroom'} compact /><Skeleton className="h-52 rounded-3xl"/><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1,2,3,4].map(item => <Skeleton key={item} className="h-28 rounded-2xl"/>)}</div><Skeleton className="h-72 rounded-3xl"/></div>;
  if (error) return <div role="alert" className="dw-card mx-auto max-w-xl p-6 text-center"><h1 className="text-xl font-extrabold text-navy-950">{language === 'de' ? 'Lehrkraft-Dashboard nicht verfügbar' : 'Teacher dashboard unavailable'}</h1><p className="mt-2 text-sm text-slate-500">{error}</p><button onClick={() => void load()} className="mt-5 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white">{language === 'de' ? 'Erneut versuchen' : 'Try again'}</button></div>;

  const classes = data?.upcomingClasses || [];
  const submissions = data?.recentSubmissions || [];
  const stats = [
    { label: t('tdash.activeBatches'), value: data?.totalBatches ?? 0, icon: CalendarCheck },
    { label: t('tdash.students'), value: data?.totalStudents ?? 0, icon: Users },
    { label: t('tdash.pendingSubs'), value: data?.pendingSubmissionsCount ?? 0, icon: ClipboardList },
    { label: t('tdash.avgScore'), value: `${data?.averageScorePercentage ?? 0}%`, icon: Award }
  ];

  return (
    <div className="mx-auto max-w-[96rem] space-y-5 pb-10 sm:space-y-6">
      <section className="dw-dark-card dw-role-hero grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="relative z-10 max-w-2xl"><span className="dw-role-hero-eyebrow text-[11px] font-bold uppercase">{language === 'de' ? 'Lehrkraft-Arbeitsbereich' : 'Teacher workspace'}</span><h1 className="mt-3 font-heading text-3xl font-extrabold text-white sm:text-4xl lg:text-[2.75rem]">{language === 'de' ? 'Guten Tag' : 'Welcome'}, <span className="text-[#f2d394]">{user?.firstName || 'Teacher'}</span></h1><p className="mt-3 max-w-xl text-sm leading-6 text-white/80">{language === 'de' ? 'Klassen verwalten, Fortschritt prüfen und die nächste starke Unterrichtsstunde planen.' : 'Manage classes, review progress and prepare the next high-impact lesson.'}</p><div className="mt-6 flex flex-wrap gap-2"><Link to="/teacher/schedule" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#e6c77f] px-5 py-2.5 text-xs font-bold text-navy-950 transition hover:bg-white"><Video className="h-4 w-4" />{language === 'de' ? 'Live-Kurs planen' : 'Schedule live class'}</Link><Link to="/teacher/assignments/new" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"><Plus className="h-4 w-4" />{language === 'de' ? 'Aufgabe erstellen' : 'Create assignment'}</Link></div></div>
        <div className="dw-role-stat relative z-10 hidden h-36 w-56 items-center justify-center lg:flex"><div className="text-center"><TrendingUp className="mx-auto h-8 w-8 text-[#e6c77f]"/><strong className="mt-2 block text-3xl text-white">{data?.reviewedThisWeek || 0}</strong><span className="text-[11px] text-white/75">{language === 'de' ? 'diese Woche bewertet' : 'reviewed this week'}</span></div></div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(({ label, value, icon: Icon }, index) => <div key={label} className="dw-card dw-metric dw-card-interactive min-w-0 p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><dt className="break-words text-xs font-semibold text-slate-600 sm:text-sm">{label}</dt><span className="dw-metric-icon"><Icon className="h-5 w-5"/></span></div><dd className="mt-3 text-3xl font-extrabold text-navy-950">{value}</dd><span aria-hidden="true" className="mt-2 block text-[10px] font-bold tracking-[.2em] text-[#a4762c]">0{index + 1} / 04</span></div>)}</dl>

      <nav aria-label={language === 'de' ? 'Schnellaktionen' : 'Quick actions'} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[{to:'/teacher/batches',label:language==='de'?'Klassen & Anwesenheit':'Classes & attendance',icon:Users},{to:'/teacher/submissions',label:language==='de'?'Arbeiten bewerten':'Review submissions',icon:CheckCircle2},{to:'/teacher/materials',label:language==='de'?'Material hochladen':'Upload material',icon:FileUp},{to:'/teacher/exams',label:language==='de'?'Prüfungen verwalten':'Manage exams',icon:ClipboardList}].map(({to,label,icon:Icon}) => <Link key={to} to={to} className="dw-card dw-card-interactive group flex items-center gap-3 p-3.5 text-xs font-bold text-navy-900 sm:text-sm"><span className="dw-action-icon"><Icon className="h-5 w-5"/></span><span className="min-w-0 flex-1 break-words">{label}</span><ArrowRight className="hidden h-4 w-4 text-slate-300 group-hover:text-germanRed sm:block"/></Link>)}</nav>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(18rem,.72fr)]">
        <section className="dw-card min-w-0 p-4 sm:p-5"><div className="flex items-center justify-between"><div><h2 className="dw-section-title text-lg">{t('tdash.submissionsTitle')}</h2><p className="mt-1 text-xs text-slate-500">{t('tdash.submissionsSubtitle')}</p></div><Link to="/teacher/submissions" className="text-xs font-bold text-navy-700 hover:text-germanRed">{language === 'de' ? 'Alle ansehen' : 'View all'} →</Link></div><div className="mt-5 space-y-2.5">{submissions.length ? submissions.slice(0,6).map((submission: any) => <Link key={`${submission.type}-${submission.id}`} to={`/teacher/submissions?tab=${submission.type === 'SPEAKING' ? 'speaking' : 'writing'}`} className="group flex min-w-0 items-center gap-3 rounded-2xl border border-[#e9dcc6] bg-[#fffcf6] p-3 transition hover:border-[#d8c19a] hover:bg-white"><span className="dw-action-icon">{submission.type === 'SPEAKING' ? <Mic className="h-5 w-5"/> : <PenTool className="h-5 w-5"/>}</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm text-navy-950">{submission.studentName}</strong><small className="block truncate text-slate-500">{submission.assignmentTitle}</small></span><span className="hidden text-[11px] text-slate-400 sm:block">{submission.submittedAt ? new Date(submission.submittedAt).toLocaleDateString() : ''}</span><ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-germanRed"/></Link>) : <div className="rounded-2xl bg-[#f7f2e8] p-8 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-[#a4762c]"/><p className="mt-3 text-sm font-semibold text-navy-800">{language === 'de' ? 'Keine offenen Einreichungen.' : 'No submissions waiting for review.'}</p></div>}</div></section>

        <aside className="space-y-4"><section className="dw-card p-5"><div className="flex items-center justify-between"><h2 className="font-extrabold text-navy-950">{language === 'de' ? 'Nächste Live-Kurse' : 'Upcoming live classes'}</h2><Video className="h-5 w-5 text-germanRed"/></div><div className="mt-4 space-y-3">{classes.length ? classes.slice(0,3).map((item: any) => <div key={item.id} className="rounded-2xl border border-[#e9dcc6] p-3"><strong className="block text-sm text-navy-950">{item.title}</strong><span className="mt-2 flex items-center gap-2 text-xs text-slate-500"><Clock3 className="h-4 w-4"/>{new Date(item.startsAt).toLocaleString()}</span>{item.batch?.name || item.batchName ? <span className="mt-1 block text-[11px] text-slate-400">{item.batch?.name || item.batchName}</span> : null}</div>) : <p className="rounded-xl bg-[#f7f2e8] p-4 text-sm text-slate-500">{language === 'de' ? 'Noch keine Live-Kurse geplant.' : 'No live classes scheduled yet.'}</p>}</div><Link to="/teacher/schedule" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-white">{language === 'de' ? 'Zeitplan öffnen' : 'Open schedule'}<ArrowRight className="h-4 w-4"/></Link></section>
        <section className="dw-dark-card p-5"><div className="relative z-10"><CalendarCheck className="h-6 w-6 text-[#e5b751]"/><h2 className="mt-3 font-extrabold">{language === 'de' ? 'Unterricht vorbereiten' : 'Prepare your class'}</h2><p className="mt-2 text-sm leading-6 text-white/60">{language === 'de' ? 'Materialien, Aufgaben und Anwesenheit sind von deinem Klassenbereich erreichbar.' : 'Materials, assignments and attendance are available from your class workspace.'}</p></div></section></aside>
      </div>
    </div>
  );
}
