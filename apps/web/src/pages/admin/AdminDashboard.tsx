import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminInsights } from './AdminInsights.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { api, ApiError } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Button } from '../../components/ui/Button.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { BookOpen, BriefcaseBusiness, ChevronRight, CircleDollarSign, GraduationCap, Mail, RefreshCw, Settings, TrendingUp, Users } from 'lucide-react';

const actions = [
  { href: 'teacher-applications', key: 'ops.applications', icon: BriefcaseBusiness, tone: 'dw-action-icon' },
  { href: 'enquiries', key: 'ops.enquiries', icon: Mail, tone: 'dw-action-icon-gold' },
  { href: 'exam-overview', key: 'ops.overview', icon: GraduationCap, tone: 'dw-action-icon' },
  { href: 'settings', key: 'dash.menu.settings', icon: Settings, tone: 'dw-action-icon-gold' }
];

const metrics = [
  { key: 'totalStudents', label: 'ops.students', icon: Users },
  { key: 'totalTeachers', label: 'adash.teachers', icon: GraduationCap },
  { key: 'totalEnrollments', label: 'ops.enrollments', icon: BookOpen },
  { key: 'totalCompletedLessons', label: 'ops.lessons', icon: TrendingUp }
];

function Distribution({ title, rows, field }: { title: string; rows: any; field: string }) {
  const { t, language } = useLanguage();
  const valid = Array.isArray(rows) && rows.length > 0 && rows.every(row => typeof row?.[field] === 'string' && Number.isFinite(row.count));
  const max = valid ? Math.max(1, ...rows.map(row => row.count)) : 1;
  return (
    <section className="dw-card min-w-0 p-4 sm:p-5">
      <h2 className="dw-section-title text-base sm:text-lg">{title}</h2>
      {valid ? (
        <ul className="mt-5 space-y-4">
          {rows.map((row: any) => {
            const raw = row[field];
            const day = new Date(`${raw}T12:00:00Z`);
            const label = field === 'level' ? raw.split(' ')[0] : Number.isNaN(day.getTime()) ? raw : day.toLocaleDateString(language, { day: 'numeric', month: 'short', timeZone: 'UTC' });
            return (
              <li key={raw} className="grid grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-xs">
                <span className="font-semibold text-slate-600">{label}</span>
                <div className="h-2 overflow-hidden rounded-full bg-[#ede1cb]"><div className="h-full rounded-full bg-gradient-to-r from-[#946313] to-[#c18d2f]" style={{ width: `${row.count / max * 100}%` }} /></div>
                <strong className="text-right text-navy-900">{row.count}</strong>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-5 rounded-xl bg-[#f7f2e8] p-4 text-sm text-slate-500">{t('ops.noData')}</p>}
    </section>
  );
}

export function AdminDashboard() {
  const { t, language } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [insights, setInsights] = useState<any>(null);
  const [insightsError, setInsightsError] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [accessDenied, setAccessDenied] = useState(false);
  const [revision, retry] = useState(0);

  useEffect(() => {
    let current = true;
    setStatus('loading');
    setAccessDenied(false);
    setInsightsError(false);
    setInsights(null);
    api.get<any>('/admin/dashboard-insights').then(response => { if (current && response.success) setInsights(response.insights); }).catch(() => { if (current) setInsightsError(true); });
    api.get<any>('/admin/analytics').then(response => {
      if (!response.success || !response.analytics || typeof response.analytics !== 'object' || Array.isArray(response.analytics)) throw Error();
      if (current) { setData(response.analytics); setStatus('ready'); }
    }).catch((error: unknown) => {
      if (current) {
        setAccessDenied(error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403));
        setStatus('error');
      }
    });
    return () => { current = false; };
  }, [revision]);

  return (
    <section className="mx-auto max-w-[90rem] space-y-5 pb-10 sm:space-y-6">
      <div className="dw-dark-card dw-role-hero grid gap-5 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="relative z-10 max-w-2xl">
          <span className="dw-role-hero-eyebrow text-[11px] font-bold uppercase">{language === 'de' ? 'Plattformverwaltung' : 'Platform command centre'}</span>
          <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">{t('adash.title')}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/80">{language === 'de' ? 'Lernende, Lehrkräfte, Kurse und tägliche Vorgänge auf einen Blick verwalten.' : 'Manage learners, teachers, courses and daily operations from one focused workspace.'}</p>
        </div>
        <div className="relative z-10 grid grid-cols-2 gap-2 text-center sm:flex">
          <div className="dw-role-stat min-w-28 px-4 py-3"><span className="block text-2xl font-extrabold text-white">{Number.isFinite(data?.activeStudentsLast30Days) ? data?.activeStudentsLast30Days : '—'}</span><span className="text-[11px] text-white/75">{t('adash.activeStudents')}</span></div>
          <div className="dw-role-stat min-w-28 px-4 py-3"><span className="block text-2xl font-extrabold text-white">{Number.isFinite(data?.averageExerciseScore) ? `${data?.averageExerciseScore}%` : '—'}</span><span className="text-[11px] text-white/75">{t('ops.average')}</span></div>
        </div>
      </div>

      <nav aria-label={t('ops.actions')} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {actions.map(({ href, key, icon: Icon, tone }) => (
          <Link key={href} to={`/admin/${href}`} className="dw-card dw-card-interactive group flex min-w-0 items-center gap-3 p-3 sm:p-4">
            <span className={`dw-action-icon ${tone}`}><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1 break-words text-xs font-bold text-navy-900 sm:text-sm">{t(key)}</span>
            <ChevronRight className="hidden h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-germanRed sm:block" />
          </Link>
        ))}
      </nav>

      {status === 'loading' && <div className="space-y-3"><LoadingState title={language === 'de' ? 'Dashboard wird geladen' : 'Loading academy dashboard'} compact /><div aria-hidden="true" className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(item => <div key={item.key} className="dw-skeleton h-28 rounded-2xl border border-[#e5d8bf]" />)}</div></div>}
      {status === 'error' && <div role="alert" className="dw-card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold text-rose-700">{accessDenied
          ? (language === 'de' ? 'Dieses Konto hat keinen Admin-Zugriff. Melden Sie sich mit einem Admin-Konto an.' : 'This account does not have admin access. Sign in with an admin account.')
          : t('ops.analyticsError')}</p>
        {accessDenied
          ? <Button onClick={async () => { await logout(); navigate('/login', { replace: true }); }}>{language === 'de' ? 'Konto wechseln' : 'Switch account'}</Button>
          : <Button onClick={() => retry(value => value + 1)}><RefreshCw className="h-4 w-4" />{t('ops.retry')}</Button>}
      </div>}

      {status === 'ready' && data && <>
        {insights ? <AdminInsights insights={insights} /> : insightsError ? <div role="alert" className="dw-card p-4 text-sm text-amber-800">{language === 'de' ? 'Die tägliche Übersicht konnte nicht geladen werden.' : 'Could not load the daily overview.'} <button className="font-bold underline" onClick={() => retry(value => value + 1)}>{language === 'de' ? 'Erneut versuchen' : 'Retry'}</button></div> : <LoadingState title={language === 'de' ? 'Tägliche Übersicht wird geladen' : 'Loading daily overview'} compact />}
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(({ key, label, icon: Icon }, index) => (
            <div key={key} className="dw-card dw-metric dw-card-interactive min-w-0 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2"><dt className="break-words text-xs font-semibold text-slate-600 sm:text-sm">{t(label)}</dt><span className="dw-metric-icon"><Icon className="h-4 w-4" /></span></div>
              <dd className="mt-3 font-heading text-3xl font-extrabold text-navy-950">{Number.isFinite(data[key]) ? data[key] : t('ops.noData')}</dd>
              <span aria-hidden="true" className="mt-2 block text-[10px] font-bold tracking-[.2em] text-[#a4762c]">0{index + 1} / 04</span>
            </div>
          ))}
        </dl>
        <div className="grid gap-4 lg:grid-cols-2"><Distribution title={t('ops.trend')} rows={data.registrationTrend} field="date" /><Distribution title={t('adash.chartCefr')} rows={data.levelDistribution} field="level" /></div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link to="/admin/courses" className="dw-card dw-card-interactive flex items-center gap-4 p-5"><span className="dw-action-icon h-12 w-12"><BookOpen /></span><span><strong className="block text-navy-900">{t('adash.addCourse')}</strong><small className="text-slate-500">{Number.isFinite(data.totalCourses) ? `${data.totalCourses} ${t('ops.courseCount')}` : t('ops.noData')}</small></span><ChevronRight className="ml-auto h-5 w-5 text-slate-300" /></Link>
          <div className="dw-card flex items-center gap-4 p-5"><span className="dw-action-icon dw-action-icon-gold h-12 w-12"><CircleDollarSign /></span><span><strong className="block text-navy-900">{language === 'de' ? 'Zahlungen' : 'Payments'}</strong><small className="text-slate-500">{language === 'de' ? 'Zahlungsverwaltung wird vorbereitet' : 'Payment management is being prepared'}</small></span></div>
        </div>
      </>}
    </section>
  );
}
