import type React from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    hint?: string;
}

export function Input({ className, label, error, hint, ...props }: InputProps) {
    return (
        <div className="w-full space-y-1.5">
            {label && (
                <label className="block text-sm font-medium text-slate-700">
                    {label}
                </label>
            )}
            <input
                className={cn(
                    'flex h-9 w-full rounded-lg border bg-white px-3 py-2 text-sm',
                    'transition-colors duration-150',
                    'placeholder:text-slate-400',
                    'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1',
                    'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
                    error
                        ? 'border-red-300 focus:ring-red-500'
                        : 'border-slate-200 hover:border-slate-300',
                    className
                )}
                {...props}
            />
            {hint && !error && (
                <p className="text-xs text-slate-500">{hint}</p>
            )}
            {error && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                    <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    {error}
                </p>
            )}
        </div>
    );
}
