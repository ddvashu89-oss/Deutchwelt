import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';

const actions = [
  ['teacher-applications', 'ops.applications'], ['enquiries', 'ops.enquiries'], ['exam-overview', 'ops.overview'],
  ['students', 'adash.manageStu'], ['courses', 'adash.addCourse'], ['teachers', 'adash.inviteTeacher']
];
const metrics = [
  ['totalStudents','ops.students'], ['totalTeachers','adash.teachers'], ['totalEnrollments','ops.enrollments'],
  ['totalCompletedLessons','ops.lessons'], ['activeStudentsLast30Days','adash.activeStudents'],
  ['totalCourses','ops.courseCount'], ['averageExerciseScore','ops.average'], ['enquiriesCount','ops.enquiries']
];

function Distribution({ title, rows, field }: { title: string; rows: any; field: string }) {
  const { t, language } = useLanguage();
  const valid = Array.isArray(rows) && rows.length > 0 && rows.every(r => typeof r?.[field] === 'string' && Number.isFinite(r.count));
  const max = valid ? Math.max(1, ...rows.map(r => r.count)) : 1;
  return <section className="min-w-0 rounded-xl border bg-white p-4">
    <h2 className="mb-4 font-bold text-navy">{title}</h2>
    {valid ? <ul className="space-y-2">{rows.map(row => {
      const raw = row[field];
      const day = new Date(raw + 'T12:00:00Z');
      const label = field === 'level' ? raw.split(' ')[0] : Number.isNaN(day.getTime()) ? raw : day.toLocaleDateString(language, { day:'numeric', month:'short', timeZone:'UTC' });
      return <li key={raw} className="flex items-center gap-3 text-sm"><span className="w-20">{label}</span><div className="h-2 flex-1 rounded bg-forest-50"><div className="h-full rounded bg-forest-700" style={{width: row.count / max * 100 + '%'}} /></div><strong>{row.count}</strong></li>;
    })}</ul> : <p>{t('ops.noData')}</p>}
  </section>;
}

export function AdminDashboard() {
  const { t } = useLanguage();
  const [data,setData] = useState<Record<string,any> | null>(null);
  const [status,setStatus] = useState('loading');
  const [revision,retry] = useState(0);
  useEffect(() => {
    let current = true;
    setStatus('loading');
    api.get<any>('/admin/analytics').then(res => {
      if (!res.success || !res.analytics || typeof res.analytics !== 'object' || Array.isArray(res.analytics)) throw Error();
      if (current) { setData(res.analytics); setStatus('ready'); }
    }).catch(() => { if (current) setStatus('error'); });
    return () => { current = false; };
  }, [revision]);
  return <section className="mx-auto max-w-6xl space-y-5">
    <h1 className="page-title text-3xl font-bold text-navy">{t('adash.title')}</h1>
    <nav aria-label={t('ops.actions')} className="grid gap-2 min-[390px]:grid-cols-2 md:grid-cols-3">
      {actions.map(([href,key]) => <Link key={href} to={'/admin/'+href} className="rounded-lg border border-forest-200 bg-white px-4 py-3 font-semibold text-forest-800 hover:bg-forest-50">{t(key)}</Link>)}
    </nav>
    {status === 'loading' && <p role="status">{t('ops.loading')}</p>}
    {status === 'error' && <div role="alert" className="space-y-3 rounded-xl border bg-white p-4"><p>{t('ops.analyticsError')}</p><Button onClick={() => retry(n => n+1)}>{t('ops.retry')}</Button></div>}
    {status === 'ready' && data && <>
      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">{metrics.map(([key,label]) =>
        <div key={key} className="min-w-0 rounded-lg border bg-white p-3 sm:p-4"><dt className="break-words text-sm text-dark-muted">{t(label)}</dt><dd className="mt-1 font-heading text-xl font-bold text-navy">{Number.isFinite(data[key]) ? data[key] + (key === 'averageExerciseScore' ? '%' : '') : t('ops.noData')}</dd></div>)}</dl>
      <div className="grid gap-4 md:grid-cols-2"><Distribution title={t('ops.trend')} rows={data.registrationTrend} field="date"/><Distribution title={t('adash.chartCefr')} rows={data.levelDistribution} field="level"/></div>
    </>}
  </section>;
}
