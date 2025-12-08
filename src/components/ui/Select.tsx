import type React from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
    error?: string;
    options: Array<{ value: string; label: string }>;
}

export function Select({
    className,
    label,
    error,
    options,
    ...props
}: SelectProps) {
    return (
        <div className="w-full space-y-1.5">
            {label && (
                <label className="block text-sm font-medium text-slate-700">
                    {label}
                </label>
            )}
            <div className="relative">
                <select
                    className={cn(
                        'flex h-9 w-full appearance-none rounded-lg border bg-white px-3 py-2 pr-8 text-sm',
                        'transition-colors duration-150',
                        'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1',
                        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
                        error
                            ? 'border-red-300 focus:ring-red-500'
                            : 'border-slate-200 hover:border-slate-300',
                        className
                    )}
                    {...props}
                >
                    {options.map(opt => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
            {error && (
                <p className="text-xs text-red-600">{error}</p>
            )}
        </div>
    );
}

