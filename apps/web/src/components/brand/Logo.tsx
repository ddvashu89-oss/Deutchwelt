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
  const sizes = { xs: 'w-24 h-7', sm: 'w-36 h-9', md: 'w-[200px] h-[52px]', lg: 'w-[280px] h-[72px]', xl: 'w-[340px] h-[88px]' };
  const content = (
    <span className={cn('brand-logo relative inline-block shrink-0 overflow-hidden rounded-md', iconOnly ? 'h-10 w-10' : sizes[size], className)} data-icon-only={iconOnly || undefined} data-tone={tone}>
      <img src="/brand-logo-v2.png" alt="Deutsch Welts" className="absolute left-0 top-0 w-full max-w-none" />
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
