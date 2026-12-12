import React from 'react';
import { BookOpen } from 'lucide-react';
import { cn } from '../../lib/utils.js';

export function LoadingMark({ className, small = false }: { className?: string; small?: boolean }) {
  return <span aria-hidden="true" className={cn('dw-loading-mark', small ? 'dw-loading-mark-small' : '', className)}>
    {!small && <BookOpen className="h-5 w-5 text-navy" strokeWidth={1.8} />}
  </span>;
}

export function LoadingState({ title = 'Loading', detail, compact = false, className }: { title?: string; detail?: string; compact?: boolean; className?: string }) {
  return <div role="status" aria-live="polite" aria-busy="true" className={cn('flex items-center gap-4 rounded-2xl border border-[#e5d8bf] bg-[#fffcf6] text-navy shadow-subtle', compact ? 'px-4 py-3' : 'px-5 py-6', className)}>
    <LoadingMark small={compact} />
    <div className="min-w-0"><p className="font-semibold">{title}…</p>{detail && <p className="mt-0.5 text-sm text-dark-muted">{detail}</p>}</div>
  </div>;
}
