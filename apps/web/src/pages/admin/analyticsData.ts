export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;

export const CEFR_COLORS: Record<(typeof CEFR_LEVELS)[number], string> = {
  A1: '#7654d6',
  A2: '#0f8e88',
  B1: '#3578c9',
  B2: '#b77b19',
  C1: '#c85a77',
  C2: '#238962'
};

export function registrationSeries(rows: unknown) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => typeof row?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(row.count) && row.count >= 0)
    .map(row => ({ date: row.date as string, count: row.count as number }));
}

export function cefrSeries(rows: unknown) {
  const counts = Object.fromEntries(CEFR_LEVELS.map(level => [level, 0])) as Record<(typeof CEFR_LEVELS)[number], number>;
  if (Array.isArray(rows)) {
    for (const row of rows) {
      const level = typeof row?.level === 'string' ? row.level.split(' ')[0].toUpperCase() : '';
      if (CEFR_LEVELS.includes(level as (typeof CEFR_LEVELS)[number]) && Number.isFinite(row.count) && row.count >= 0) {
        counts[level as (typeof CEFR_LEVELS)[number]] += row.count;
      }
    }
  }
  const total = CEFR_LEVELS.reduce((sum, level) => sum + counts[level], 0);
  return { total, levels: CEFR_LEVELS.map(level => ({ level, count: counts[level], percent: total ? counts[level] / total * 100 : 0, color: CEFR_COLORS[level] })) };
}

export function enrollmentSeries(rows: unknown) {
  if (!Array.isArray(rows)) return [];
  return rows.filter(row => typeof row?.courseTitle === 'string' && Number.isFinite(row.enrollments) && row.enrollments >= 0)
    .map(row => ({ title: row.courseTitle as string, enrollments: row.enrollments as number }))
    .sort((a, b) => b.enrollments - a.enrollments);
}
