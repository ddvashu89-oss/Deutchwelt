import React, { InputHTMLAttributes, forwardRef } from 'react';
import { cn } from '../../lib/utils.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', label, error, helperText, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || props.name || generatedId;

    return (
      <div className="w-full space-y-1.5 font-sans">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-bold text-gray-700 tracking-wide">
            {label}
          </label>
        )}
        <input
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? inputId + '-hint' : undefined}
          id={inputId}
          type={type}
          ref={ref}
          className={cn(
            'flex h-11 w-full rounded-2xl border border-gray-200 bg-white px-4 py-2 text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-forest-800/15 focus:border-forest-800 transition-all disabled:cursor-not-allowed disabled:opacity-50 shadow-xs',
            error && 'border-rose-400 focus:ring-rose-400/20 focus:border-rose-500',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={inputId + '-hint'} className="text-xs text-rose-600 font-semibold">{error}</p>
        ) : helperText ? (
          <p id={inputId + '-hint'} className="text-xs text-gray-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, any>(
  ({ className, label, error, helperText, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id || props.name || generatedId;

    return (
      <div className="w-full space-y-1.5 font-sans">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-bold text-gray-700 tracking-wide">
            {label}
          </label>
        )}
        <textarea
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helperText ? inputId + '-hint' : undefined}
          id={inputId}
          ref={ref}
          className={cn(
            'flex w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-forest-800/15 focus:border-forest-800 transition-all disabled:cursor-not-allowed disabled:opacity-50 shadow-xs',
            error && 'border-rose-400 focus:ring-rose-400/20 focus:border-rose-500',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={inputId + '-hint'} className="text-xs text-rose-600 font-semibold">{error}</p>
        ) : helperText ? (
          <p id={inputId + '-hint'} className="text-xs text-gray-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
Textarea.displayName = 'Textarea';
