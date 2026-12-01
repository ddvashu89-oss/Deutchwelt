import React, { HTMLAttributes } from 'react';
import { cn } from '../../lib/utils.js';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-sm bg-gradient-to-r from-forest-100 via-forest-50 to-forest-100', className)}
      {...props}
    />
  );
}
