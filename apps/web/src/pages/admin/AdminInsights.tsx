import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.js';
import { ArrowRight, BookOpen, CalendarDays, ClipboardCheck, Users } from 'lucide-react';

type Insights = {
  actions: { pendingStudents: number; pendingTeachers: number; newEnquiries: number; unassignedStudents: number };
  courses: { id: string; title: string; level: string; status: string; publishedLessons: number; draftLessons: number; emptyLessons: number; ready: boolean }[];
  students: { inactiveCount: number; neverStartedCount: number; lowScoreCount: number; attention: { id: string; name: string; level: string; inactive: boolean; neverStarted: boolean; lowScore: boolean }[] };
  batches: { id: string; name: string; level: string; activeCount: number; maxStudents: number; remaining: number; isActive: boolean; teachers: string[]; nextClass?: string | null; averageProgress?: number }[];
  reviews: { exams: number; writing: number; speaking: number };
};

const section = 'dw-card min-w-0 p-5 sm:p-6';
const link = 'inline-flex items-center gap-1 text-xs font-bold text-navy-800 hover:text-germanRed';

function CapacityRing({ current, max, language }: { current: number; max: number; language: string }) {
  const percent = max > 0 ? Math.min(100, Math.max(0, current / max * 100)) : 0;
  return <div className="mt-3 flex items-center gap-3" aria-label={`${current} / ${max} ${language === 'de' ? 'Plätze belegt' : 'seats filled'}`}>
    <div aria-hidden="true" className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#7654d6 ${percent}%, #e9e3da 0)` }}>
      <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fffdf9] text-[10px] font-bold text-navy-950">{Math.round(percent)}%</span>
    </div>
    <div className="min-w-0"><strong className="block text-sm text-navy-950">{current} / {max}</strong><span className="text-xs text-slate-600">{language === 'de' ? 'Plätze belegt' : 'Seats filled'}</span></div>
  </div>;
}

export function AdminInsights({ insights }: { insights: Insights }) {
  const { language } = useLanguage();
  const de = language === 'de';
  const tasks = [
    { label: de ? 'Studentenfreigaben' : 'Student approvals', count: insights.actions.pendingStudents, href: '/admin/students' },
    { label: de ? 'Lehrkraft-Bewerbungen' : 'Teacher applications', count: insights.actions.pendingTeachers, href: '/admin/teacher-applications' },
    { label: de ? 'Neue Anfragen' : 'New enquiries', count: insights.actions.newEnquiries, href: '/admin/enquiries' },
    { label: de ? 'Ohne Kursgruppe' : 'Students without a batch', count: insights.actions.unassignedStudents, href: '/admin/students' }
  ];
  const reviewTasks = [
    { label: de ? 'Prüfungen' : 'Mock exams', count: insights.reviews.exams, href: '/admin/reviews' },
    { label: de ? 'Schreibaufgaben' : 'Writing assignments', count: insights.reviews.writing, href: '/admin/reviews' },
    { label: de ? 'Sprechübungen' : 'Speaking practice', count: insights.reviews.speaking, href: '/admin/reviews' }
  ];
  return <div className="space-y-4" aria-label={de ? 'Tägliche Übersicht' : 'Daily operations'}>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className={section}>
        <div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-[#946313]"/><h2 className="dw-section-title text-lg">{de ? 'Heute zu erledigen' : 'Action queue'}</h2></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">{tasks.map(task => <Link key={task.label} to={task.href} className="flex items-center justify-between gap-2 rounded-xl border border-[#e5d8bf] bg-[#fffcf6] p-3 transition hover:border-[#946313] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#946313]"><span className="text-sm font-semibold text-navy-900">{task.label}</span><span className="rounded-full bg-navy-900 px-2.5 py-1 text-xs font-bold text-white">{task.count}</span></Link>)}</div>
      </section>
      <section className={section}>
        <div className="flex items-center gap-2"><ClipboardCheck className="h-5 w-5 text-[#946313]"/><h2 className="dw-section-title text-lg">{de ? 'Bewertungen offen' : 'Review queue'}</h2></div>
        <p className="mt-2 text-sm text-slate-500">{de ? 'Eingereichte Arbeiten, die noch bewertet werden müssen.' : 'Submitted work awaiting a grade.'}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">{reviewTasks.map(task => <Link key={task.label} to={task.href} className="rounded-xl border border-[#e5d8bf] bg-[#fffcf6] p-3 hover:border-[#946313]"><strong className="block text-2xl text-navy-950">{task.count}</strong><span className="text-xs text-slate-600">{task.label}</span></Link>)}</div>
      </section>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className={section}>
        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-[#946313]"/><h2 className="dw-section-title text-lg">{de ? 'Kursbereitschaft' : 'Course readiness'}</h2></div><Link className={link} to="/admin/courses">{de ? 'Kurse öffnen' : 'Manage courses'}<ArrowRight className="h-4 w-4"/></Link></div>
        {insights.courses.length ? <ul className="mt-4 divide-y divide-[#e5d8bf]">{insights.courses.map(course => <li key={course.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-bold text-navy-950">{course.title} · {course.level}</p><p className="text-xs text-slate-600">{course.publishedLessons} {de ? 'veröffentlichte Lektionen' : 'published lessons'} · {course.draftLessons} {de ? 'Entwürfe' : 'drafts'} · {course.emptyLessons} {de ? 'ohne Inhalt' : 'without content'}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${course.ready ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{course.ready ? (de ? 'Bereit' : 'Ready') : (de ? 'Prüfen' : 'Needs attention')}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">{de ? 'Noch keine Kurse. Erstellen Sie den ersten Kurs.' : 'No courses yet. Create the first course.'}</p>}
      </section>
      <section className={section}>
        <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-[#946313]"/><h2 className="dw-section-title text-lg">{de ? 'Lernende im Blick' : 'Student activity'}</h2></div><Link className={link} to="/admin/students">{de ? 'Studierende öffnen' : 'View students'}<ArrowRight className="h-4 w-4"/></Link></div>
        <p className="mt-2 text-xs text-slate-500">{de ? 'Inaktiv bedeutet 14 Tage ohne Lernaktivität.' : 'Inactive means no learning activity for 14 days.'}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">{[[insights.students.inactiveCount,de?'Inaktiv':'Inactive'],[insights.students.neverStartedCount,de?'Nie begonnen':'Never started'],[insights.students.lowScoreCount,de?'Niedrige Prüfung':'Low exam score']].map(([value,label])=><div key={label} className="rounded-xl bg-[#f7f2e8] p-3"><strong className="block text-xl text-navy-950">{value}</strong><span className="text-xs text-slate-600">{label}</span></div>)}</div>
        {insights.students.attention.length > 0 && <ul className="mt-3 space-y-2">{insights.students.attention.map(student => <li key={student.id} className="flex justify-between gap-2 rounded-xl border border-[#e5d8bf] p-2.5 text-sm"><span className="font-semibold text-navy-950">{student.name} · {student.level}</span><span className="text-right text-xs text-amber-800">{[student.inactive && (de?'Inaktiv':'Inactive'),student.neverStarted && (de?'Nie begonnen':'Never started'),student.lowScore && (de?'Prüfung unter Mindestpunktzahl':'Below exam pass score')].filter(Boolean).join(' · ')}</span></li>)}</ul>}
      </section>
    </div>
    <section className={section}>
      <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><CalendarDays className="h-5 w-5 text-[#946313]"/><h2 className="dw-section-title text-lg">{de ? 'Kursgruppen' : 'Batch overview'}</h2></div><Link className={link} to="/admin/batches">{de ? 'Kursgruppen öffnen' : 'Manage batches'}<ArrowRight className="h-4 w-4"/></Link></div>
      {insights.batches.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{insights.batches.map(batch => <article key={batch.id} className="rounded-xl border border-[#e5d8bf] bg-[#fffcf6] p-4"><div className="flex items-center justify-between gap-2"><h3 className="font-bold text-navy-950">{batch.name} · {batch.level}</h3><span className="text-xs text-slate-500">{batch.isActive ? (de?'Aktiv':'Active') : (de?'Inaktiv':'Inactive')}</span></div><p className="mt-2 text-sm text-slate-700">{batch.activeCount}/{batch.maxStudents} {de ? 'Plätze belegt' : 'seats filled'} · {batch.remaining} {de?'frei':'open'}</p><CapacityRing current={batch.activeCount} max={batch.maxStudents} language={language} /><p className="mt-2 text-xs text-slate-600">{de ? 'Ø Kursfortschritt' : 'Average course progress'} · {batch.averageProgress ?? 0}%</p><p className="mt-2 text-xs text-slate-600">{batch.teachers.length ? batch.teachers.join(', ') : (de?'Keine Lehrkraft zugewiesen':'No teacher assigned')}</p>{batch.nextClass && <p className="mt-1 text-xs text-slate-600">{de?'Nächster Unterricht':'Next class'} · {new Date(batch.nextClass).toLocaleString(language)}</p>}</article>)}</div> : <p className="mt-4 text-sm text-slate-500">{de ? 'Noch keine Kursgruppen.' : 'No batches yet.'}</p>}
    </section>
  </div>;
}
