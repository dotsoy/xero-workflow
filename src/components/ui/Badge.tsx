import type React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'outline';
}

export function Badge({
    className,
    variant = 'default',
    ...props
}: BadgeProps) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                'transition-colors duration-150',
                {
                    'bg-blue-100 text-blue-700': variant === 'default',
                    'bg-slate-100 text-slate-700': variant === 'secondary',
                    'bg-emerald-100 text-emerald-700': variant === 'success',
                    'bg-amber-100 text-amber-700': variant === 'warning',
                    'bg-red-100 text-red-700': variant === 'error',
                    'border border-slate-200 text-slate-600 bg-transparent': variant === 'outline',
                },
                className
            )}
            {...props}
        />
    );
}

