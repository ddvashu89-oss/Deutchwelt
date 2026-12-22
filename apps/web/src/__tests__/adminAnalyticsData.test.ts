import { describe, expect, it } from 'vitest';
import { cefrSeries, enrollmentSeries, registrationSeries } from '../pages/admin/analyticsData.js';

describe('admin analytics data', () => {
  it('keeps zero registration days at zero and sums real daily counts', () => {
    const series = registrationSeries([{ date: '2026-12-16', count: 0 }, { date: '2026-12-17', count: 2 }, { date: '2026-12-18', count: 0 }]);
    expect(series.map(day => day.count)).toEqual([0, 2, 0]);
    expect(series.reduce((sum, day) => sum + day.count, 0)).toBe(2);
  });

  it('calculates CEFR percentages from categorized students and includes all six levels', () => {
    const result = cefrSeries([{ level: 'A1 Beginner', count: 6 }, { level: 'A2 Elementary', count: 2 }]);
    expect(result.total).toBe(8);
    expect(result.levels.map(level => level.level)).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    expect(result.levels.map(level => level.percent)).toEqual([75, 25, 0, 0, 0, 0]);
    expect(cefrSeries([]).total).toBe(0);
  });

  it('ignores malformed values and sorts actual enrollment totals', () => {
    expect(enrollmentSeries([{ courseTitle: 'A1', enrollments: 0 }, { courseTitle: 'B1', enrollments: 3 }, { courseTitle: 'Bad', enrollments: -1 }]))
      .toEqual([{ title: 'B1', enrollments: 3 }, { title: 'A1', enrollments: 0 }]);
    expect(registrationSeries(undefined)).toEqual([]);
  });
});
