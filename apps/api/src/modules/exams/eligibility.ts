interface ExamWindow {
  status: string;
  opensAt: Date | null;
  closesAt: Date | null;
  maxAttempts: number;
}
interface Attempt { status: string; expiresAt: Date }

export function eligibility(exam: ExamWindow, membership: string | undefined, attempts: Attempt[], now: Date) {
  if (exam.status !== 'PUBLISHED') return { visible: false, action: exam.status === 'ARCHIVED' ? 'archived' : 'draft' };
  if (!membership) return { visible: false, action: 'wrongBatch' };
  if (membership !== 'ACTIVE') return { visible: false, action: 'inactive' };
  if (exam.opensAt && exam.opensAt > now) return { visible: true, action: 'scheduled' };
  if (exam.closesAt && exam.closesAt <= now) return { visible: true, action: 'closed' };
  if (attempts.some(a => a.status === 'IN_PROGRESS' && a.expiresAt > now)) return { visible: true, action: 'resume' };
  return { visible: true, action: attempts.length >= exam.maxAttempts ? 'exhausted' : 'start' };
}
