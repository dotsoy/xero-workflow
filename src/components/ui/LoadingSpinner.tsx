import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
    className?: string;
    size?: 'sm' | 'md' | 'lg';
    label?: string;
}

export function LoadingSpinner({ className, size = 'md', label }: LoadingSpinnerProps) {
    const sizeClasses = {
        sm: 'h-4 w-4',
        md: 'h-6 w-6',
        lg: 'h-8 w-8'
    };

    return (
        <div className={cn('flex flex-col items-center justify-center gap-2', className)}>
            <div className="relative">
                {/* Outer ring */}
                <div
                    className={cn(
                        'rounded-full border-2 border-slate-200',
                        sizeClasses[size]
                    )}
                />
                {/* Spinning arc */}
                <div
                    className={cn(
                        'absolute inset-0 rounded-full border-2 border-transparent border-t-blue-500 animate-spin',
                        sizeClasses[size]
                    )}
                />
            </div>
            {label && (
                <span className="text-xs text-slate-500 font-medium">{label}</span>
            )}
        </div>
    );
}
