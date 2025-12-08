import type React from 'react';
import { cn } from '@/lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'elevated' | 'bordered';
}

export function Card({ className, variant = 'default', children, ...props }: CardProps) {
    return (
        <div
            className={cn(
                'rounded-xl bg-white',
                {
                    'border border-slate-200': variant === 'default' || variant === 'bordered',
                    'shadow-lg shadow-slate-200/50': variant === 'elevated',
                    'shadow-sm': variant === 'default',
                },
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
}

interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardHeader({ className, ...props }: CardHeaderProps) {
    return (
        <div
            className={cn('flex flex-col space-y-1.5 p-4 pb-0', className)}
            {...props}
        />
    );
}

interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export function CardTitle({ className, ...props }: CardTitleProps) {
    return (
        <h3
            className={cn('text-base font-semibold leading-none tracking-tight text-slate-900', className)}
            {...props}
        />
    );
}

interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export function CardDescription({ className, ...props }: CardDescriptionProps) {
    return (
        <p
            className={cn('text-sm text-slate-500', className)}
            {...props}
        />
    );
}

interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardContent({ className, ...props }: CardContentProps) {
    return <div className={cn('p-4', className)} {...props} />;
}

interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardFooter({ className, ...props }: CardFooterProps) {
    return (
        <div
            className={cn('flex items-center p-4 pt-0', className)}
            {...props}
        />
    );
}

