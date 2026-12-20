import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { hasStartedLearning, lessonAction } from '../../lib/lessonAction.js';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { CertificateModal } from '../../components/ui/CertificateModal.js';
import { ArrowRight, Award, BookOpen, CalendarDays, CheckCircle2, Clock3, Flame, GraduationCap, Play, Sparkles, Target, Trophy, Video } from 'lucide-react';

const formatClassTime = (value?: string) => value ? new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : '';

export function StudentDashboard() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [certificates, setCertificates] = useState<any[]>([]);
  const [selectedCertificate, setSelectedCertificate] = useState<any | null>(null);

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [dashboard, certificateResponse]: any = await Promise.all([
        api.get('/student/dashboard'),
        api.get('/student/certificates').catch(() => ({ certificates: [] }))
      ]);
      if (!dashboard?.success) throw new Error('Dashboard unavailable');
      setData(dashboard.stats);
      setCertificates(certificateResponse?.certificates || []);
    } catch (requestError: any) {
      setError(requestError?.message || 'Could not load your learning dashboard.');
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  if (loading) return <div className="space-y-4" aria-busy="true"><LoadingState title={language === 'de' ? 'Lernbereich wird geladen' : 'Loading your learning space'} compact /><Skeleton className="h-60 rounded-3xl" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1,2,3,4].map(item => <Skeleton key={item} className="h-28 rounded-2xl" />)}</div><div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-72 rounded-3xl lg:col-span-2" /><Skeleton className="h-72 rounded-3xl" /></div></div>;
  if (error) return <div role="alert" className="dw-card mx-auto max-w-xl p-6 text-center"><h1 className="font-heading text-xl font-bold text-navy-950">{language === 'de' ? 'Dashboard konnte nicht geladen werden' : 'We could not load your dashboard'}</h1><p className="mt-2 text-sm text-slate-500">{error}</p><button onClick={() => void load()} className="mt-5 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white">{language === 'de' ? 'Erneut versuchen' : 'Try again'}</button></div>;

  const enrollments = data?.enrollments || [];
  const progress = enrollments.length ? Math.round(enrollments.reduce((sum: number, item: any) => sum + (item.progressPercentage || 0), 0) / enrollments.length) : 0;
  const classes = data?.upcomingClasses || [];
  const nextLesson = data?.continueLesson;
  const started = hasStartedLearning(data);
  const action = lessonAction(started, language);
  const lessonUrl = nextLesson?.id ? `/lessons/${nextLesson.id}` : '/student/courses';
  const currentCourse = enrollments.find((course: any) => course.courseSlug === nextLesson?.courseSlug) ?? enrollments[0];
  const courseProgress = Math.round(currentCourse?.progressPercentage ?? 0);
  const courseStarted = currentCourse?.hasStarted ?? started;
  const courseStatus = courseProgress >= 100 ? (language === 'de' ? 'Abgeschlossen' : 'Completed')
    : courseStarted ? (language === 'de' ? 'In Bearbeitung' : 'In progress')
    : (language === 'de' ? 'Noch nicht begonnen' : 'Not started');
  const currentLevel = data?.currentLevel || user?.studentProfile?.currentLevel || 'A1';
  const dailyGoal = data?.dailyGoalMinutes || 20;
  const dailyProgress = Math.min(100, Math.round(((data?.minutesSpentToday || 0) / dailyGoal) * 100));

  const stats = [
    { label: language === 'de' ? 'Meine Kurse' : 'My courses', value: data?.enrolledCoursesCount ?? 0, icon: BookOpen },
    { label: language === 'de' ? 'Live-Kurse' : 'Live classes', value: classes.length, icon: Video },
    { label: language === 'de' ? 'Lernserie' : 'Learning streak', value: `${data?.streakDays || 0}d`, icon: Flame },
    { label: language === 'de' ? 'Niveau' : 'Current level', value: currentLevel, icon: Award }
  ];

  return (
    <div className="mx-auto max-w-[96rem] space-y-5 pb-10 sm:space-y-6">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,.75fr)]">
        <div className="dw-student-hero dw-dark-card relative min-h-[270px] overflow-hidden shadow-card">
          <img src="/german-hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#102a43] via-[#102a43]/90 to-[#102a43]/30" />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#946313] via-[#e5b751] to-[#f5dea5]" />
          <div className="relative z-10 flex min-h-[270px] max-w-2xl flex-col justify-center p-6 sm:p-8">
            <span className="dw-role-hero-eyebrow mb-3 text-[11px] font-bold uppercase">{language === 'de' ? `Dein ${currentLevel}-Lernpfad` : `Your ${currentLevel} learning path`}</span>
            <h1 className="font-heading text-3xl font-extrabold leading-tight text-white sm:text-4xl lg:text-5xl">{language === 'de' ? 'Willkommen zurück' : 'Welcome back'}, <span className="text-[#f2c96b]">{user?.firstName || 'Student'}!</span></h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-white/90">{language === 'de' ? 'Jede Lektion bringt dich näher an fließendes Deutsch.' : 'Every lesson moves you closer to confident German.'}</p>
            <Link to={lessonUrl} className="mt-6 inline-flex min-h-11 w-fit items-center gap-2 rounded-full bg-[#e6c77f] px-5 py-3 text-sm font-bold text-navy-950 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-white">{nextLesson ? action : (language === 'de' ? 'Kurse entdecken' : 'Explore courses')}<ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>

        <div className="dw-dark-card p-5 sm:p-6">
          <div className="relative z-10"><div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{language === 'de' ? 'Dein Lernfortschritt' : 'Your learning progress'}</h2><Target className="h-5 w-5 text-[#e5b751]" /></div>
            <div className="mt-5 flex items-center gap-5"><div className="dw-progress-ring relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full" style={{ '--progress': progress } as React.CSSProperties}><span className="relative z-10 text-2xl font-extrabold">{progress}%</span></div><dl className="min-w-0 space-y-3 text-xs"><div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#e6c77f]"/><dt className="text-white/75">{language === 'de' ? 'Lektionen abgeschlossen' : 'Lessons completed'}</dt><dd className="ml-auto font-bold">{data?.completedLessonsCount || 0}</dd></div><div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-[#e6c77f]"/><dt className="text-white/75">{language === 'de' ? 'Heutiges Ziel' : 'Daily goal'}</dt><dd className="ml-auto font-bold">{dailyProgress}%</dd></div><div className="flex items-center gap-2"><Trophy className="h-4 w-4 text-[#e6c77f]"/><dt className="text-white/75">{language === 'de' ? 'Übungsgenauigkeit' : 'Practice accuracy'}</dt><dd className="ml-auto font-bold">{data?.exerciseAccuracy || 0}%</dd></div></dl></div>
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(({ label, value, icon: Icon }) => <div key={label} className="dw-card dw-metric dw-card-interactive flex min-w-0 items-center gap-3 p-4 sm:p-5"><span className="dw-metric-icon h-12 w-12"><Icon className="h-6 w-6" /></span><div className="min-w-0"><dt className="truncate text-xs font-semibold text-slate-600">{label}</dt><dd className="mt-0.5 text-2xl font-extrabold text-navy-950">{value}</dd></div></div>)}</dl>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,.72fr)]">
        <div className="space-y-4">
          <section><div className="mb-3 flex items-center justify-between"><h2 className="dw-section-title text-lg">{started ? (language === 'de' ? 'Weiterlernen' : 'Continue learning') : (language === 'de' ? 'Loslegen' : 'Start learning')}</h2><Link to="/student/courses" className="text-xs font-bold text-navy-700 hover:text-germanRed">{language === 'de' ? 'Alle Kurse' : 'View all'} →</Link></div>
            <div className="dw-card grid min-h-48 overflow-hidden sm:grid-cols-[13rem_minmax(0,1fr)]">
              <div className="relative min-h-40 bg-[#e5d8bf]">
                <img src="/german-hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover"/>
                <span className="absolute left-3 top-3 rounded-full bg-[#946313] px-3 py-1 text-[10px] font-bold text-white">{courseStatus}</span>
              </div>
              <div className="flex min-w-0 flex-col justify-center p-5">
                <span className="text-xs font-bold text-germanRed">{currentCourse?.level || currentLevel}</span>
                <h3 className="mt-1 truncate text-xl font-extrabold text-navy-950">{nextLesson?.courseTitle || currentCourse?.courseTitle || (language === 'de' ? 'Deutschkurs' : 'German course')}</h3>
                <p className="mt-1 text-sm text-slate-500">
                  {nextLesson ? `${nextLesson.unitTitle} · ${nextLesson.title}`
                    : started ? (language === 'de' ? 'Wähle deine nächste Lektion.' : 'Choose your next lesson.')
                    : (language === 'de' ? 'Wähle einen Kurs für deine erste Lektion.' : 'Choose a course to start your first lesson.')}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#ede1cb]">
                    <div className="h-full rounded-full bg-[#946313]" style={{ width: `${courseProgress}%` }} />
                  </div>
                  <span className="text-xs font-bold text-navy-800">{courseProgress}%</span>
                </div>
                <Link to={lessonUrl} className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white">
                  <Play className="h-3.5 w-3.5" />{action}
                </Link>
              </div>
            </div>
          </section>

          <section><div className="mb-3 flex items-center justify-between"><h2 className="dw-section-title text-lg">{language === 'de' ? 'Meine Kurse' : 'My courses'}</h2><Link to="/student/courses" className="text-xs font-bold text-navy-700 hover:text-germanRed">{language === 'de' ? 'Alle ansehen' : 'View all'} →</Link></div><div className="grid gap-3 md:grid-cols-2">{enrollments.length ? enrollments.slice(0,4).map((course: any) => <Link key={course.id} to={`/courses/${course.courseSlug}`} className="dw-card dw-card-interactive p-4"><div className="flex items-start justify-between gap-3"><span className="rounded-lg bg-[#946313] px-2 py-1 text-[10px] font-bold text-white">{course.level}</span><ArrowRight className="h-4 w-4 text-slate-300" /></div><h3 className="mt-3 font-bold text-navy-950">{course.courseTitle}</h3><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ede1cb]"><div className="h-full rounded-full bg-gradient-to-r from-[#946313] to-[#d6aa55]" style={{ width: `${course.progressPercentage || 0}%` }} /></div><p className="mt-2 text-[11px] text-slate-500">{course.progressPercentage || 0}% {t('sdash.completed')}</p></Link>) : <div className="dw-card p-5 text-sm text-slate-500 md:col-span-2">{language === 'de' ? 'Noch keine Kurse zugewiesen.' : 'No courses assigned yet.'}</div>}</div></section>
        </div>

        <aside className="space-y-4">
          <section className="dw-card p-5"><div className="flex items-center justify-between"><h2 className="text-base font-extrabold text-navy-950">{language === 'de' ? 'Nächster Live-Kurs' : 'Upcoming live class'}</h2><Video className="h-5 w-5 text-germanRed" /></div>{classes[0] ? <div className="mt-4"><span className="rounded-full bg-mint-100 px-2.5 py-1 text-[10px] font-bold text-germanRed">LIVE CLASS</span><h3 className="mt-3 font-bold text-navy-950">{classes[0].title}</h3><p className="mt-2 flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-4 w-4" />{formatClassTime(classes[0].startsAt)}</p>{classes[0].batchName && <p className="mt-1 text-xs text-slate-500">{classes[0].batchName}</p>}<a href={classes[0].meetingUrl || '#'} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-xs font-bold text-white">{language === 'de' ? 'Kurs beitreten' : 'Join class'}<ArrowRight className="h-4 w-4" /></a></div> : <p className="mt-4 rounded-xl bg-[#f7f2e8] p-4 text-sm text-slate-500">{language === 'de' ? 'Keine Live-Kurse geplant.' : 'No live classes scheduled.'}</p>}</section>
          <section className="dw-dark-card p-5"><div className="relative z-10"><div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-[#e5b751]"/><h2 className="font-extrabold">{language === 'de' ? 'Persönliche Empfehlung' : 'Personal recommendation'}</h2></div><p className="mt-3 text-sm leading-6 text-white/80">{dailyProgress < 100 ? (language === 'de' ? `Noch ${Math.max(0, dailyGoal - (data?.minutesSpentToday || 0))} Minuten bis zu deinem Tagesziel.` : `${Math.max(0, dailyGoal - (data?.minutesSpentToday || 0))} minutes left to reach today’s goal.`) : (language === 'de' ? 'Tagesziel erreicht. Stark gemacht!' : 'Daily goal complete. Great work!')}</p><Link to="/student/vocabulary" className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-white">{language === 'de' ? 'Vokabeln üben' : 'Practice vocabulary'}<ArrowRight className="h-4 w-4" /></Link></div></section>
          {certificates.length > 0 && <button onClick={() => setSelectedCertificate(certificates[0])} className="dw-card dw-card-interactive flex w-full items-center gap-3 p-4 text-left"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Award /></span><span><strong className="block text-sm text-navy-950">{language === 'de' ? 'Mein Zertifikat' : 'My certificate'}</strong><small className="text-slate-500">{language === 'de' ? 'Ansehen und herunterladen' : 'View and download'}</small></span></button>}
        </aside>
      </div>

      <CertificateModal isOpen={Boolean(selectedCertificate)} onClose={() => setSelectedCertificate(null)} certificate={selectedCertificate} />
    </div>
  );
}
