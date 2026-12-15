import { describe, expect, it } from 'vitest';
import { hasStartedLearning, lessonAction } from '../lib/lessonAction.js';

describe('student lesson button', () => {
  it('shows Start lesson for a new student with or without a course', () => {
    for (const enrollments of [[], [{ progressPercentage: 0 }]]) {
      expect(lessonAction(hasStartedLearning({ enrollments }), 'en')).toBe('Start lesson');
    }
  });

  it('shows Resume learning for an opened lesson even at zero percent', () => {
    const started = hasStartedLearning({ hasStartedLearning: true, completedLessonsCount: 0 });
    expect(lessonAction(started, 'en')).toBe('Resume learning');
  });

  it('recognizes progress saved before lesson starts were tracked', () => {
    expect(hasStartedLearning({ completedLessonsCount: 1 })).toBe(true);
    expect(hasStartedLearning({ enrollments: [{ progressPercentage: 0 }, { progressPercentage: 5 }] })).toBe(true);
  });

  it('also switches the German action', () => {
    expect(lessonAction(false, 'de')).toBe('Lektion starten');
    expect(lessonAction(true, 'de')).toBe('Weiterlernen');
  });
});
