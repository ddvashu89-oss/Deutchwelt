import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils.js';

interface LogoProps {
  className?: string;
  showTagline?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  iconOnly?: boolean;
  asLink?: boolean;
  tone?: 'default' | 'inverse';
}

export function Logo({
  className,
  showTagline = true,
  size = 'md',
  iconOnly = false,
  asLink = true,
  tone = 'default'
}: LogoProps) {
  const sizes = {
    xs: { mark: 'h-7 w-7', name: 'text-[10px]', line: 'text-[5px]', gap: 'gap-1' },
    sm: { mark: 'h-9 w-9', name: 'text-[13px]', line: 'text-[7px]', gap: 'gap-1.5' },
    md: { mark: 'h-12 w-12', name: 'text-[18px]', line: 'text-[9px]', gap: 'gap-2' },
    lg: { mark: 'h-16 w-16', name: 'text-[24px]', line: 'text-[11px]', gap: 'gap-2.5' },
    xl: { mark: 'h-20 w-20', name: 'text-[30px]', line: 'text-[13px]', gap: 'gap-3' }
  };
  const visual = sizes[size];
  const content = (
    <span className={cn('inline-flex shrink-0 items-center', visual.gap, className)}>
      <img src="/brand-mark.png" alt={iconOnly ? 'DeutschWelt' : ''} className={cn('shrink-0 object-contain', visual.mark)} />
      {!iconOnly && <span className="flex min-w-0 flex-col whitespace-nowrap">
        <span className={cn('font-heading font-black tracking-[-.055em]', visual.name, tone === 'inverse' ? 'text-white' : 'text-[#0a2548]')} style={{ lineHeight: 1 }}>DEUTSCHWELT</span>
        {showTagline && <span className={cn('mt-0.5 font-semibold tracking-normal', visual.line, tone === 'inverse' ? 'text-white/80' : 'text-[#0a2548]')} style={{ lineHeight: 1 }}>GERMAN LANGUAGE &amp; CULTURE</span>}
      </span>}
    </span>
  );

  if (!asLink) {
    return content;
  }

  return (
    <Link to="/" className="inline-flex items-center rounded-md" aria-label="DeutschWelt">
      {content}
    </Link>
  );
}
