import type { Language } from '../context/LanguageContext.js';

interface LearningStats {
  hasStartedLearning?: boolean;
  completedLessonsCount?: number;
  enrollments?: { hasStarted?: boolean; progressPercentage?: number }[];
}

export function hasStartedLearning(stats: LearningStats) {
  return stats.hasStartedLearning ?? (
    (stats.completedLessonsCount ?? 0) > 0 ||
    !!stats.enrollments?.some(course => course.hasStarted || (course.progressPercentage ?? 0) > 0)
  );
}

export function lessonAction(started: boolean, language: Language) {
  if (language === 'de') return started ? 'Weiterlernen' : 'Lektion starten';
  return started ? 'Resume learning' : 'Start lesson';
}
