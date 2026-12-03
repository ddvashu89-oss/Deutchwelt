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
  showTagline = false,
  size = 'md',
  iconOnly = false,
  asLink = true,
  tone = 'default'
}: LogoProps) {
  const sizes = { xs: 'h-7', sm: 'h-9', md: 'h-12', lg: 'h-16', xl: 'h-20' };
  const content = (
    <span className={cn('inline-flex shrink-0 items-center gap-2.5', className)}>
      <img src="/logo.svg" alt={iconOnly ? 'DeutschWelt' : ''} className={cn(sizes[size], 'w-auto drop-shadow-sm')} />
      {!iconOnly && <span className={cn('flex flex-col', tone === 'inverse' ? 'text-white' : 'text-navy-950')}>
        <span className="font-heading text-[1.35rem] font-extrabold leading-none tracking-[-0.04em]">Deutsch<span className="text-germanRed">Welt</span></span>
        {showTagline && <span className={cn('mt-1 text-[10px] font-semibold tracking-wide', tone === 'inverse' ? 'text-white/65' : 'text-navy-600')}>Lerne. Sprich. Wachse.</span>}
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
