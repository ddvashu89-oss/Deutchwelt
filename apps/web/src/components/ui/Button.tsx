import React, { ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils.js';
import { LoadingMark } from './LoadingState.js';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'outline-white' | 'ghost' | 'danger' | 'default' | 'germanRed';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading = false, children, disabled, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center font-bold rounded-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none active:scale-[0.98] select-none';

    const variants = {
      primary: 'bg-navy-950 text-white hover:bg-navy-800 focus-visible:ring-[#b48231] shadow-[0_10px_22px_-14px_rgba(16,42,67,.8)]',
      default: 'bg-navy text-white hover:bg-navy-900 focus-visible:ring-navy shadow-xs',
      secondary: 'bg-[#ead29c] text-navy-950 hover:bg-[#f2dfb3] focus-visible:ring-[#b48231] shadow-xs',
      germanRed: 'bg-germanRed text-white hover:bg-germanRed-600 focus-visible:ring-germanRed shadow-xs',
      outline: 'border border-[#e5d8bf] bg-[#fffcf6] text-navy-900 hover:border-[#d8c19a] hover:bg-[#f7f2e8] focus-visible:ring-navy shadow-xs',
      'outline-white': 'border border-white/30 bg-transparent text-white hover:bg-white/10 hover:border-white/60 focus-visible:ring-white',
      ghost: 'text-navy-900 hover:bg-[#f4ead5] focus-visible:ring-navy',
      danger: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600'
    };

    const sizes = {
      sm: 'min-h-9 text-xs px-3.5 py-1.5 gap-1.5',
      md: 'min-h-11 text-sm px-5 py-2.5 gap-2',
      lg: 'text-base px-6 py-3.5 gap-2.5'
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <LoadingMark small className="shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
