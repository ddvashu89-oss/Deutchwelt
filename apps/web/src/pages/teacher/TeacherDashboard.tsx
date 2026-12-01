import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { Button } from '../../components/ui/Button.js';
import { Badge } from '../../components/ui/Badge.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import {
  Users,
  Video,
  Upload,
  ClipboardList,
  Award,
  ArrowUpRight,
  PenTool,
  Mic,
  Clock,
} from 'lucide-react';

export function TeacherDashboard() {
  const { t } = useLanguage();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const res: any = await api.get('/teacher/dashboard');
        if (res.success) {
          setData(res.stats);
        }
      } catch (e) {
        console.error('Error loading teacher dashboard:', e);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse sm:space-y-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-10 w-48 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 rounded-2xl sm:h-36 sm:rounded-3xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8 font-sans sm:space-y-7 sm:pb-12">
      {/* 1. Header Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle sm:rounded-3xl sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#336a88]">Teacher workspace</p>
          <h1 className="page-title mt-1 font-heading text-3xl font-extrabold leading-tight tracking-tight text-[#254c65] sm:text-4xl">
            {t('tdash.title')}
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#526775] sm:text-sm">
            {t('tdash.subtitle')}
          </p>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:w-auto lg:min-w-[300px]">
          <Link to="/teacher/schedule" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#ddd7cc] bg-white px-4 py-2.5 text-xs font-bold text-[#24364d] shadow-xs sm:text-sm">
            <Video className="h-4 w-4 text-[#336a88]" />
            Manage live classes
          </Link>

          <Link to="/teacher/materials" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#336a88] px-4 py-2.5 text-xs font-bold text-white shadow-sm sm:text-sm">
            <Upload className="h-4 w-4 text-white/80" />
            Upload resources
          </Link>
        </div>
      </div>

      {/* 2. 4 Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {/* Card 1: Featured Forest Green */}
        <div className="group flex min-w-0 flex-col justify-between rounded-2xl border border-[#263a53] bg-[#254c65] p-4 text-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-card sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between">
            <span className="pr-2 text-xs font-medium leading-snug text-white/75 sm:text-sm">
              {t('tdash.activeBatches')}
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-[#f0c6a3] sm:h-8 sm:w-8">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <div className="mb-1 mt-3 sm:mb-2 sm:mt-4">
            <div className="font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              {data?.totalBatches ?? 0}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] font-semibold text-white sm:text-xs">
                Assigned batches
              </span>
              <span className="text-[9px] leading-snug text-white/60 sm:text-xs">{t('tdash.goexams')}</span>
            </div>
          </div>
        </div>

        {/* Card 2: White Card - Students */}
        <div className="group flex min-w-0 flex-col justify-between rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle transition-all hover:-translate-y-0.5 hover:shadow-card sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between">
            <span className="pr-2 text-xs font-medium leading-snug text-[#526775] sm:text-sm">
              {t('tdash.students')}
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#cfdce0] bg-[#f7f4ec] text-[#526775] sm:h-8 sm:w-8">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <div className="mb-1 mt-3 sm:mb-2 sm:mt-4">
            <div className="flex flex-wrap items-baseline gap-x-2 font-serif text-3xl font-medium tracking-tight text-[#254c65] sm:text-4xl">
              {data?.totalStudents ?? 0}
              <span className="font-sans text-xs font-semibold text-[#647781] sm:text-base">{t('tdash.studentsUnit')}</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[9px] font-medium leading-snug text-[#587a69] sm:text-xs">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>Enrolled in your assigned batches</span>
            </div>
          </div>
        </div>

        {/* Card 3: White Card - Pending Submissions */}
        <div className="group flex min-w-0 flex-col justify-between rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle transition-all hover:-translate-y-0.5 hover:shadow-card sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between">
            <span className="pr-2 text-xs font-medium leading-snug text-[#526775] sm:text-sm">
              {t('tdash.pendingSubs')}
            </span>
            <Link
              to="/teacher/submissions"
              aria-label="Review submissions"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#cfdce0] bg-[#f7f4ec] text-[#526775] transition-colors hover:bg-[#e4eff4] hover:text-[#336a88] sm:h-8 sm:w-8"
            >
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="mb-1 mt-3 sm:mb-2 sm:mt-4">
            <div className="flex flex-wrap items-baseline gap-x-2 font-serif text-3xl font-medium tracking-tight text-[#254c65] sm:text-4xl">
              {data?.pendingSubmissionsCount ?? 0}
              <span className="font-sans text-xs font-semibold text-[#a17736] sm:text-base">{t('tdash.pendingUnit')}</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[9px] font-medium leading-snug text-[#a17736] sm:text-xs">
              <ClipboardList className="h-3.5 w-3.5 shrink-0" />
              <span>{t('tdash.pendingHint')}</span>
            </div>
          </div>
        </div>

        {/* Card 4: White Card - Avg Score */}
        <div className="group flex min-w-0 flex-col justify-between rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle transition-all hover:-translate-y-0.5 hover:shadow-card sm:rounded-3xl sm:p-6">
          <div className="flex items-start justify-between">
            <span className="pr-2 text-xs font-medium leading-snug text-[#526775] sm:text-sm">
              {t('tdash.avgScore')}
            </span>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#cfdce0] bg-[#f7f4ec] text-[#526775] sm:h-8 sm:w-8">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <div className="mb-1 mt-3 sm:mb-2 sm:mt-4">
            <div className="flex flex-wrap items-baseline gap-x-2 font-serif text-3xl font-medium tracking-tight text-[#254c65] sm:text-4xl">
              {data?.averageScorePercentage ?? 0}%
              <span className="font-sans text-xs font-semibold text-[#647781] sm:text-base">{t('tdash.avgUnit')}</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[9px] font-medium leading-snug text-[#587a69] sm:text-xs">
              <Award className="h-3.5 w-3.5 shrink-0 text-[#587a69]" />
              <span>{t('tdash.avgHint')}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Main Review & Quick Upload Section */}
      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(17rem,0.8fr)] xl:items-start">
        {/* Left 2 Columns: Submissions Queue */}
        <div className="flex min-w-0 flex-col rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle sm:rounded-3xl sm:p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-medium text-[#254c65] sm:text-xl">
                {t('tdash.submissionsTitle')}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#526775]">{t('tdash.submissionsSubtitle')}</p>
            </div>
            <Link
              to="/teacher/submissions"
              className="shrink-0 text-xs font-bold text-[#336a88] transition-colors hover:text-[#a93236]"
            >
              Alle ansehen →
            </Link>
          </div>

          <div className="min-w-0 space-y-2.5 sm:space-y-3">
            {data?.recentSubmissions && data.recentSubmissions.length > 0 ? (
              data.recentSubmissions.map((sub: any) => (
                <div
                  key={sub.id}
                  className="flex min-w-0 flex-col gap-3 rounded-xl border border-[#eee9df] bg-[#faf8f2] p-3 transition-colors hover:bg-[#f6f2e9] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:rounded-2xl sm:p-4"
                >
                  <div className="flex min-w-0 items-start gap-3 sm:items-center">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        sub.type === 'SPEAKING'
                          ? 'bg-[#e4eff4] text-[#b43e40]'
                          : 'bg-[#e8eee8] text-[#587a69]'
                      }`}
                    >
                      {sub.type === 'SPEAKING' ? (
                        <Mic className="h-4 w-4" />
                      ) : (
                        <PenTool className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-xs font-bold leading-snug text-[#254c65]">
                        {sub.assignmentTitle}
                      </p>
                      <p className="mt-1 break-words text-[11px] leading-relaxed text-[#526775] sm:text-[11px]">
                        {t('tdash.participant')} <span className="font-semibold text-[#34445a]">{sub.studentName}</span> <span aria-hidden="true">·</span> {t('tdash.submitted')} {new Date(sub.submittedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/teacher/submissions"
                    className="inline-flex min-h-10 shrink-0 items-center justify-center self-end rounded-lg border border-[#ddd7cc] bg-white px-4 py-2 text-xs font-bold text-[#24364d] shadow-xs transition-colors hover:border-[#336a88]/40 hover:bg-[#e4eff4] hover:text-[#b43e40] sm:self-auto"
                  >
                    Bewerten
                  </Link>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-[#526775]">
                {t('tdash.noSubs')}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Class Schedule Widget */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#cfdce0] bg-[#fffffc] p-4 shadow-subtle sm:rounded-3xl sm:p-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-lg font-medium text-[#254c65] sm:text-xl">
                Nächste Live-Klasse
              </h2>
              <span className="rounded-md border border-[#efdad4] bg-[#fbefed] px-2 py-1 text-[11px] font-bold text-[#b43e40]">
                Heute
              </span>
            </div>

            <div className="space-y-2 rounded-xl border border-[#e9e2d4] bg-[#f8f4eb] p-4 sm:rounded-2xl">{(data?.upcomingClasses || []).slice(0, 2).map((session: any) => <article key={session.id}><span className="text-[11px] font-bold uppercase tracking-wider text-[#336a88]">{session.batch?.name || 'Batch'}</span><p className="font-serif text-lg font-medium leading-snug text-[#254c65]">{session.title}</p><p className="flex items-center gap-2 text-xs"><Clock className="h-3.5 w-3.5 text-[#336a88]" />{new Date(session.startsAt).toLocaleString()} · {session.durationMinutes} min</p></article>)}{!data?.upcomingClasses?.length && <p className="text-sm text-[#526775]">No upcoming sessions. Create a class to notify your batch.</p>}</div>

            <p className="mt-4 text-xs leading-relaxed text-[#526775]">
              {t('tdash.liveDesc')}
            </p>
          </div>

          <Link to="/teacher/schedule" className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#254c65] py-3 text-xs font-bold text-white shadow-sm sm:mt-6">
            <Video className="h-4 w-4 text-[#f0c6a3]" />
            Manage schedule and attendance
          </Link>
        </div>
      </div>

    </div>
  );
}
