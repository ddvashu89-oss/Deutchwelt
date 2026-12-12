import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.js';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { LoadingState } from '../../components/ui/LoadingState.js';

type Student = {id:string; firstName:string; lastName:string; email:string};
type Batch = {id:string; name:string};
type Report = { memberships:{batch:Batch; status:string}[]; exams:{id:string; title:string; batch:Batch; status:string; opensAt:string|null; closesAt:string|null; visible:boolean; action:string}[] };

export function AdminExamOverview() {
  const {t,language} = useLanguage();
  const [students,setStudents] = useState<Student[]>([]);
  const [id,select] = useState('');
  const [report,setReport] = useState<Report|null>(null);
  const [error,setError] = useState(false);
  const [loading,setLoading] = useState(true);
  const [revision,retry] = useState(0);
  useEffect(() => {
    let current = true;
    setReport(null); setError(false); setLoading(true);
    async function load() {
      if (id) {
        const response = await api.get<Report>('/admin/exam-overview/'+encodeURIComponent(id));
        if (current) setReport(response);
      } else {
        const response = await api.get<{students:Student[]}>('/admin/students');
        if (current) setStudents(response.students);
      }
    }
    load().catch(() => { if (current) setError(true); }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  },[id,revision]);
  const date = (value:string|null) => value ? new Date(value).toLocaleString(language) : t('ops.unbounded');
  return <section className="mx-auto max-w-5xl space-y-4">
    <h1 className="page-title text-3xl font-bold">{t('ops.overview')}</h1>
    <label className="block space-y-2"><span>{t('ops.selectStudent')}</span>
      <select className="block w-full rounded-lg border p-3" value={id} onChange={e=>{setReport(null);select(e.target.value);}}>
        <option value="">{t('ops.selectStudent')}</option>{students.map(s=><option key={s.id} value={s.id}>{s.firstName} {s.lastName} · {s.email}</option>)}
      </select>
    </label>
    {loading && <LoadingState title={t('ops.loading').replace(/\s*…$/, '')} compact />}
    {error && <div role="alert"><p>{t('ops.reportError')}</p><Button onClick={()=>retry(n=>n+1)}>{t('ops.retry')}</Button></div>}
    {!loading && !error && !students.length && <p>{t('ops.noStudents')}</p>}
    {report && <>
      <h2 className="font-bold">{t('ops.memberships')}</h2>
      {report.memberships.length ? <ul>{report.memberships.map(m=><li key={m.batch.id}>{m.batch.name} · {t('ops.'+(m.status==='ACTIVE'?'active':'inactive'))}</li>)}</ul> : <p>{t('ops.noMembership')}</p>}
      {!report.exams.length && <p>{t('ops.noPapers')}</p>}
      {report.exams.map(e=><article key={e.id} className="space-y-2 rounded-xl border bg-white p-4 [overflow-wrap:anywhere]">
        <h3 className="text-lg font-bold">{e.title}</h3><p>{e.batch.name} · {t('exam.'+e.status.toLowerCase())}</p>
        <p>{t('ops.opens')} {date(e.opensAt)} · {t('ops.closes')} {date(e.closesAt)}</p>
        <p><strong>{t('ops.visible')}</strong> {t(e.visible?'ops.yes':'exam.no')}</p>
        <p><strong>{t('ops.action')}</strong> {t('ops.'+e.action)}</p>
      </article>)}
    </>}
  </section>;
}
