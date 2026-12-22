import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, GraduationCap, Users } from 'lucide-react';
import { cefrSeries, enrollmentSeries, registrationSeries } from './analyticsData.js';

const chart = {
  violet: '#7654d6',
  violetLight: '#aa8cf4',
  grid: '#e9e3da',
  axis: '#64748b',
  navy: '#183b55'
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

function ChartCard({ icon: Icon, title, subtitle, badge, children }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle: string; badge?: string; children: React.ReactNode }) {
  return <section className="min-w-0 rounded-[20px] border border-[#e3d8c8] bg-[#fffdf9] p-5 shadow-[0_12px_32px_-26px_rgba(16,42,67,.32)] sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#eee8fc] text-[#6545bf]"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0"><h2 className="font-heading text-lg font-extrabold text-navy-950">{title}</h2><p className="text-sm text-slate-600">{subtitle}</p></div>
      </div>
      {badge && <span className="rounded-full border border-[#e7dfd1] bg-[#f7f3ec] px-3 py-1 text-xs font-semibold text-navy-800">{badge}</span>}
    </div>
    {children}
  </section>;
}

function EmptyChart({ message }: { message: string }) {
  return <div className="mt-6 flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-[#ded5c7] bg-[#faf7f0] px-5 text-center text-sm text-slate-600">{message}</div>;
}

function Tip({ active, payload, label, suffix }: any) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  return <div role="status" className="rounded-xl border border-[#ded5c7] bg-[#fffdf9] px-3 py-2 text-sm shadow-lg">
    <p className="font-semibold text-navy-950">{item?.fullLabel || item?.title || label}</p>
    <p className="mt-0.5 text-slate-700">{payload[0]?.value ?? 0} {suffix}</p>
  </div>;
}

function dateLabel(date: string, language: string, full = false) {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(language, { month: 'short', day: 'numeric', ...(full ? { year: 'numeric' } : {}), timeZone: 'UTC' });
}

export function RegistrationChart({ rows, language }: { rows: unknown; language: string }) {
  const reduced = useReducedMotion();
  const entries = registrationSeries(rows).map(row => ({ ...row, label: dateLabel(row.date, language), fullLabel: dateLabel(row.date, language, true) }));
  const total = entries.reduce((sum, row) => sum + row.count, 0);
  const average = entries.length ? total / entries.length : 0;
  const de = language === 'de';
  return <ChartCard icon={Users} title={de ? 'Neue Konten' : 'New accounts'} subtitle={de ? 'Tägliche Registrierungen' : 'Daily registrations'} badge={de ? 'Letzte 7 Tage' : 'Last 7 days'}>
    {entries.length ? <>
      <div className="mt-5"><strong className="font-heading text-3xl font-extrabold text-navy-950">{total.toLocaleString(language)}</strong><p className="text-xs text-slate-600">{de ? 'Neue Konten in diesem Zeitraum' : 'New accounts this period'}</p></div>
      <div className="mt-5 h-56 min-w-0" role="img" aria-label={`${total} ${de ? 'neue Konten' : 'new accounts'}: ${entries.map(row => `${row.fullLabel} ${row.count}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={entries} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
            <defs><linearGradient id="admin-registration-violet" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={chart.violetLight} /><stop offset="100%" stopColor={chart.violet} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke={chart.grid} strokeDasharray="3 5" />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: chart.axis, fontSize: 11 }} interval={0} dy={9} />
            <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(1, Math.ceil(max))]} axisLine={false} tickLine={false} tick={{ fill: chart.axis, fontSize: 11 }} width={36} />
            <Tooltip cursor={{ fill: '#f2edfb' }} content={<Tip suffix={de ? 'Registrierungen' : 'registrations'} />} />
            <Bar dataKey="count" fill="url(#admin-registration-violet)" maxBarSize={42} radius={[8, 8, 0, 0]} isAnimationActive={!reduced} animationDuration={550} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-[#e9e3da] pt-4 text-sm"><span className="text-slate-600">{de ? 'Tagesdurchschnitt' : 'Daily average'}</span><strong className="text-navy-950">{average.toLocaleString(language, { maximumFractionDigits: 2 })}</strong></div>
    </> : <EmptyChart message={de ? 'Für diesen Zeitraum sind noch keine Registrierungsdaten verfügbar.' : 'No registration data is available for this period.'} />}
  </ChartCard>;
}

export function CefrDonutChart({ rows, language }: { rows: unknown; language: string }) {
  const reduced = useReducedMotion();
  const { total, levels } = cefrSeries(rows);
  const de = language === 'de';
  return <ChartCard icon={GraduationCap} title={de ? 'CEFR-Niveaus' : 'CEFR level distribution'} subtitle={de ? 'Verteilung der eingestuften Lernenden' : 'Categorized student proficiency'}>
    {total ? <div className="mt-5 grid min-w-0 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(11rem,.9fr)]">
      <div className="relative mx-auto h-56 w-full max-w-64" role="img" aria-label={levels.filter(item => item.count).map(item => `${item.level}: ${item.count}, ${item.percent.toFixed(1)}%`).join('; ')}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer>
            <Pie data={levels.filter(item => item.count > 0)} dataKey="count" nameKey="level" cx="50%" cy="50%" innerRadius="66%" outerRadius="90%" stroke="#fffdf9" strokeWidth={3} isAnimationActive={!reduced} animationDuration={550}>
              {levels.filter(item => item.count > 0).map(item => <Cell key={item.level} fill={item.color} />)}
            </Pie>
            <Tooltip content={({ active, payload }: any) => active && payload?.length ? <div role="status" className="rounded-xl border border-[#ded5c7] bg-[#fffdf9] px-3 py-2 text-sm shadow-lg"><strong className="text-navy-950">{payload[0].name}</strong><p className="text-slate-700">{payload[0].value} {de ? 'Lernende' : 'students'} · {(payload[0].value / total * 100).toLocaleString(language, { maximumFractionDigits: 1 })}%</p></div> : null} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><strong className="font-heading text-3xl font-extrabold text-navy-950">{total.toLocaleString(language)}</strong><span className="text-xs text-slate-600">{de ? 'Eingestuft' : 'Categorized'}</span></div>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-1" aria-label={de ? 'CEFR-Verteilung' : 'CEFR distribution'}>
        {levels.map(item => <li key={item.level} className="flex min-w-0 items-center gap-2 text-xs"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} /><span className="font-bold text-navy-900">{item.level}</span><span className="ml-auto whitespace-nowrap text-slate-600">{item.count} · {item.percent.toLocaleString(language, { maximumFractionDigits: 1 })}%</span></li>)}
      </ul>
    </div> : <EmptyChart message={de ? 'Noch keine Lernenden mit CEFR-Niveau.' : 'No students have a CEFR level yet.'} />}
  </ChartCard>;
}

export function CourseEnrollmentChart({ rows, language }: { rows: unknown; language: string }) {
  const reduced = useReducedMotion();
  const entries = enrollmentSeries(rows);
  const displayed = entries.slice(0, 8).map((entry, index) => ({ ...entry, label: entry.title.length > 16 ? `${entry.title.slice(0, 13)}…` : entry.title, key: `${index + 1}` }));
  const de = language === 'de';
  return <ChartCard icon={BookOpen} title={de ? 'Kursbelegungen' : 'Course enrollments'} subtitle={de ? 'Vergleich nach Kurs' : 'Enrollment comparison by course'} badge={entries.length > 8 ? (de ? `Top 8 von ${entries.length}` : `Top 8 of ${entries.length}`) : undefined}>
    {entries.length ? <div className="mt-5 h-56 min-w-0" role="img" aria-label={displayed.map(item => `${item.title}: ${item.enrollments}`).join('; ')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={displayed} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={chart.grid} strokeDasharray="3 5" />
          <XAxis dataKey="key" axisLine={false} tickLine={false} tick={{ fill: chart.axis, fontSize: 11 }} dy={9} interval={0} />
          <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(1, Math.ceil(max))]} axisLine={false} tickLine={false} tick={{ fill: chart.axis, fontSize: 11 }} width={36} />
          <Tooltip cursor={{ fill: '#edf3f6' }} content={<Tip suffix={de ? 'Belegungen' : 'enrollments'} />} />
          <Bar dataKey="enrollments" fill={chart.navy} maxBarSize={48} radius={[8, 8, 0, 0]} isAnimationActive={!reduced} animationDuration={550} />
        </BarChart>
      </ResponsiveContainer>
      <p className="sr-only">{displayed.map(item => `${item.key}: ${item.title}, ${item.enrollments} ${de ? 'Belegungen' : 'enrollments'}`).join('. ')}</p>
    </div> : <EmptyChart message={de ? 'Noch keine Kurse mit Belegungen.' : 'No course enrollment data is available yet.'} />}
    {entries.length > 0 && <ol className="mt-4 grid gap-x-4 gap-y-1 border-t border-[#e9e3da] pt-3 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-4">{displayed.map(item => <li key={item.key} className="min-w-0 truncate"><b className="text-navy-900">{item.key}.</b> {item.title}</li>)}</ol>}
  </ChartCard>;
}
