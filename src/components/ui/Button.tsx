import { forwardRef } from 'react';
import { Button as AriaButton } from '@ariakit/react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = 'default', size = 'md', ...props }, ref) => {
        return (
            <AriaButton
                ref={ref}
                className={cn(
                    // Base styles
                    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium',
                    'transition-all duration-150 ease-in-out',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500',
                    'disabled:pointer-events-none disabled:opacity-50',
                    'active:scale-[0.98]',
                    // Variant styles
                    {
                        // Primary - solid blue
                        'bg-gradient-to-b from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-500/25 hover:from-blue-600 hover:to-blue-700':
                            variant === 'default',
                        // Secondary - soft gray
                        'bg-slate-100 text-slate-900 hover:bg-slate-200':
                            variant === 'secondary',
                        // Outline - bordered
                        'border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900':
                            variant === 'outline',
                        // Ghost - minimal
                        'text-slate-600 hover:bg-slate-100 hover:text-slate-900':
                            variant === 'ghost',
                        // Destructive - red
                        'bg-gradient-to-b from-red-500 to-red-600 text-white shadow-sm shadow-red-500/25 hover:from-red-600 hover:to-red-700':
                            variant === 'destructive',
                    },
                    // Size styles
                    {
                        'h-8 px-3 text-xs': size === 'sm',
                        'h-9 px-4 text-sm': size === 'md',
                        'h-11 px-6 text-base': size === 'lg',
                        'h-9 w-9 p-0': size === 'icon',
                    },
                    className
                )}
                {...props}
            />
        );
    }
);

Button.displayName = 'Button';
