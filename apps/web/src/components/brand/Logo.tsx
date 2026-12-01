import React from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils.js';

interface LogoProps {
  className?: string;
  showTagline?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  iconOnly?: boolean;
  asLink?: boolean;
}

export function Logo({
  className,
  showTagline = false,
  size = 'md',
  iconOnly = false,
  asLink = true
}: LogoProps) {
  const sizes = { xs: 'h-6', sm: 'h-8', md: 'h-10', lg: 'h-14', xl: 'h-[4.5rem]' };
  const content = (
    <span className={cn('inline-flex shrink-0 items-center gap-2', className)}>
      <img src="/logo.svg" alt={iconOnly ? 'DeutschWelt' : ''} className={sizes[size]} />
      {!iconOnly && <span className="flex flex-col text-forest-900">
        <span className="font-heading text-2xl font-semibold leading-none tracking-tight">DeutschWelt</span>
        {showTagline && <span className="mt-1 text-xs">A1–B2 · Saket, Delhi</span>}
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
