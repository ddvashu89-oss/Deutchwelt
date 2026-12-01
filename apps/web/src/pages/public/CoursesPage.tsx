import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useLanguage } from '../../context/LanguageContext.js';
import { Button } from '../../components/ui/Button.js';
import { Badge } from '../../components/ui/Badge.js';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { BookOpen, Clock, CheckCircle, ArrowRight, ArrowUpRight, Filter, ShieldCheck, Sparkles } from 'lucide-react';

export function CoursesPage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLevel, setSelectedLevel] = useState<string>(() => {
    const level = searchParams.get('level')?.toUpperCase();
    return level && ['A1', 'A2', 'B1', 'B2'].includes(level) ? level : 'ALL';
  });
  const [isSandbox, setIsSandbox] = useState(false);

  useEffect(() => {
    const level = searchParams.get('level')?.toUpperCase();
    setSelectedLevel(level && ['A1', 'A2', 'B1', 'B2'].includes(level) ? level : 'ALL');
  }, [searchParams]);

  useEffect(() => {
    api.get('/system/environment')
      .then((res: any) => setIsSandbox(res?.isSandbox === true))
      .catch(() => setIsSandbox(false));
  }, []);

  useEffect(() => {
    let current = true;
    setLoading(true);
    async function loadCourses() {
      try {
        const query = selectedLevel !== 'ALL' ? { level: selectedLevel } : undefined;
        const res: any = await api.get('/courses', query);
        if (current && res.success) {
          setCourses(res.courses);
        }
      } catch (e) {
        console.error('Error fetching courses:', e);
      } finally {
        if (current) setLoading(false);
      }
    }
    loadCourses();
    return () => { current = false; };
  }, [selectedLevel]);

  return (
    <div className="course-page max-w-7xl space-y-5 sm:space-y-7">
      {/* Header */}
      <div className="max-w-3xl space-y-3">
        <span className="inline-flex text-xs font-bold uppercase tracking-wider text-forest-800 bg-forest-50 px-3 py-1 rounded-full border border-forest-200">
          {t('courses.badge')}
        </span>
        <h1 className="page-title text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-gray-950 tracking-tight">
          {t('courses.title')}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          {t('courses.subtitle')}
        </p>
      </div>

      {isSandbox && (
        <div className="p-4 rounded-3xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              <strong>Testbetrieb aktiv:</strong> Alle Kurseinschreibungen können im Testmodus kostenfrei ohne Zahlungsdaten freigeschaltet werden.
            </span>
          </div>
          <span className="text-[11px] uppercase font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0 self-start sm:self-auto border border-amber-200">
            Sandbox Modus
          </span>
        </div>
      )}

      <div className="catalogue-layout">
      {/* Filter Tabs */}
      <div className="catalogue-filters">
        <span className="text-xs font-bold uppercase text-gray-600 w-full sm:w-auto sm:mr-2 flex items-center gap-1 shrink-0">
          <Filter className="w-3.5 h-3.5" /> {t('courses.filter.label')}:
        </span>
        {['ALL', 'A1', 'A2', 'B1', 'B2'].map((lvl) => (
          <button
            key={lvl}
            aria-pressed={selectedLevel === lvl}
            onClick={() => {
              if (selectedLevel === lvl) return;
              setSelectedLevel(lvl);
              setLoading(true);
              const nextParams = new URLSearchParams(searchParams);
              if (lvl === 'ALL') nextParams.delete('level');
              else nextParams.set('level', lvl);
              setSearchParams(nextParams, { replace: true });
            }}
            className={`min-h-10 px-3 sm:px-4 py-2 rounded-full text-xs font-bold transition-all shrink-0 ${
              selectedLevel === lvl
                ? 'bg-forest-900 text-white shadow-xs'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-gray-300 hover:text-gray-950'
            }`}
          >
            {lvl === 'ALL' ? t('courses.filter.all') : `${t('courses.level')} ${lvl}`}
          </button>
        ))}
      </div>

      {/* Course List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="course-panel space-y-4">
              <Skeleton className="h-6 w-1/3 rounded-xl" />
              <Skeleton className="h-8 w-3/4 rounded-xl" />
              <Skeleton className="h-16 w-full rounded-2xl" />
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="text-center px-5 py-10 sm:py-14 bg-white rounded-3xl border border-gray-200/80 shadow-xs">
          <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-gray-950">{t('courses.empty.title')}</h3>
          <p className="text-xs text-gray-500 mt-1">{t('courses.empty.description')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="course-panel hover:shadow-card hover:border-gray-300 transition-all flex flex-col justify-between group"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-forest-900 text-mint text-xs font-black tracking-wider">
                    {course.level}
                  </span>
                  <span className="text-xs font-semibold text-gray-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-forest-700" /> {t('courses.hoursApprox')} {course.estimatedHours} {t('courses.hours')}
                  </span>
                </div>

                <div>
                  <h3 className="text-xl sm:text-2xl font-heading font-bold text-gray-950 tracking-tight">
                    {course.title}
                  </h3>
                  <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                    {course.description}
                  </p>
                </div>

                {/* Objectives */}
                {course.learningObjectives && course.learningObjectives.length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest-900">
                      {t('courses.objectives')}:
                    </p>
                    <ul className="space-y-1.5">
                      {course.learningObjectives.slice(0, 3).map((obj: string, idx: number) => (
                        <li key={idx} className="text-xs text-gray-700 flex items-start gap-2">
                          <CheckCircle className="w-3.5 h-3.5 text-mint mt-0.5 shrink-0" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-gray-400">
                  {course.units?.length ?? 0} {t('courses.units')}
                </span>

                <Link
                  to={`/courses/${course.slug}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-forest-900 hover:bg-forest-800 text-white text-xs font-bold transition-all shadow-xs"
                >
                  <span>{t('courses.viewCourse')}</span>
                  <ArrowUpRight className="w-4 h-4 text-mint" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}
