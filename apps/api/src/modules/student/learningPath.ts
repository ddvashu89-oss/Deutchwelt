interface Enrollment {
  id: string;
  courseId: string;
  progressPercentage: number;
  status: string;
  course: {
    slug: string;
    title: string;
    level: string;
    units: { title: string; lessons: { id: string; title: string }[] }[];
  };
}

interface LessonActivity {
  lessonId: string;
  isCompleted: boolean;
  updatedAt?: Date | string;
  completedAt?: Date | string | null;
}

// Inputs contain published lessons in curriculum order. A suggested lesson alone
// isn't evidence of a start, and opening one doesn't earn completion credit.
export function learningPath(enrollments: Enrollment[], activity: LessonActivity[]) {
  const byLesson = new Map(activity.map(row => [row.lessonId, row]));
  const courses = enrollments.map(({ course, ...enrollment }) => {
    const lessons = course.units.flatMap(unit => unit.lessons.map(lesson => ({
      id: lesson.id, title: lesson.title, unitTitle: unit.title,
      courseSlug: course.slug, courseTitle: course.title
    })));
    let lastActivity = 0;
    let lastOpen = 0;
    let resume: typeof lessons[number] | null = null;
    const completedLessonIds: string[] = [];
    for (const lesson of lessons) {
      const row = byLesson.get(lesson.id);
      if (!row) continue;
      const time = new Date(row.updatedAt ?? row.completedAt ?? 0).getTime();
      lastActivity = Math.max(lastActivity, time);
      if (row.isCompleted) completedLessonIds.push(lesson.id);
      else if (time >= lastOpen) {
        lastOpen = time;
        resume = lesson;
      }
    }
    const next = resume ?? lessons.find(lesson => !byLesson.get(lesson.id)?.isCompleted);
    return {
      id: enrollment.id, courseId: enrollment.courseId, status: enrollment.status,
      courseSlug: course.slug, courseTitle: course.title, level: course.level,
      progressPercentage: enrollment.progressPercentage, completedLessonIds,
      hasStarted: !!resume || completedLessonIds.length > 0 || enrollment.progressPercentage > 0 || enrollment.status === 'COMPLETED',
      continueLesson: enrollment.status === 'ACTIVE' ? next ?? null : null,
      lastActivity
    };
  });

  const current = courses.filter(c => c.continueLesson)
    .sort((a, b) => Number(b.hasStarted) - Number(a.hasStarted) || b.lastActivity - a.lastActivity)[0];
  return {
    enrollments: courses.map(({ lastActivity, ...course }) => course),
    continueLesson: current?.continueLesson ?? null,
    hasStartedLearning: activity.length > 0 || courses.some(c => c.hasStarted)
  };
}
