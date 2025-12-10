import {
    Button as AriaButton,
    Select as AriaSelect,
    SelectItem,
    SelectPopover,
    SelectProvider,
    useSelectStore,
} from '@ariakit/react';
import { cn } from '@/lib/utils';
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

// ============================================================================
// Button
// ============================================================================
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg' | 'icon';
}

export function Button({
    children,
    className,
    variant = 'default',
    size = 'md',
    ...props
}: ButtonProps) {
    return (
        <AriaButton
            className={cn(
                'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium',
                'transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                'disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
                variant === 'default' && 'bg-blue-600 text-white hover:bg-blue-700',
                variant === 'secondary' && 'bg-slate-100 text-slate-900 hover:bg-slate-200',
                variant === 'outline' && 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                variant === 'ghost' && 'text-slate-600 hover:bg-slate-100',
                variant === 'destructive' && 'bg-red-600 text-white hover:bg-red-700',
                size === 'sm' && 'h-8 px-3 text-xs',
                size === 'md' && 'h-9 px-4 text-sm',
                size === 'lg' && 'h-11 px-6 text-base',
                size === 'icon' && 'h-9 w-9 p-0',
                className
            )}
            {...props}
        >
            {children}
        </AriaButton>
    );
}

// ============================================================================
// Cards
// ============================================================================
export function Card({ children, className, onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
    return (
        <div
            className={cn('rounded-xl border border-slate-200 bg-white shadow-sm', className)}
            onClick={onClick}
        >
            {children}
        </div>
    );
}

export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('p-4 border-b border-slate-100', className)}>{children}</div>;
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return <h3 className={cn('text-base font-semibold text-slate-900', className)}>{children}</h3>;
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('p-4', className)}>{children}</div>;
}

// ============================================================================
// Badge
// ============================================================================
export function Badge({
    children,
    className,
    variant = 'default'
}: {
    children: React.ReactNode;
    className?: string;
    variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'outline';
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                variant === 'default' && 'bg-blue-100 text-blue-800',
                variant === 'secondary' && 'bg-slate-100 text-slate-800',
                variant === 'success' && 'bg-emerald-100 text-emerald-800',
                variant === 'warning' && 'bg-amber-100 text-amber-800',
                variant === 'error' && 'bg-red-100 text-red-800',
                variant === 'outline' && 'border border-slate-200 bg-white text-slate-600',
                className
            )}
        >
            {children}
        </span>
    );
}

// ============================================================================
// Loading Spinner
// ============================================================================
export function LoadingSpinner({ size = 'md', label, className }: { size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }) {
    const sizeClasses = {
        sm: 'h-4 w-4',
        md: 'h-6 w-6',
        lg: 'h-10 w-10'
    };
    return (
        <div className={cn('flex flex-col items-center gap-2', className)}>
            <div className={cn('animate-spin rounded-full border-2 border-slate-200 border-t-blue-600', sizeClasses[size])} />
            {label && <span className="text-sm text-slate-500">{label}</span>}
        </div>
    );
}

// ============================================================================
// Select (LabelSelect)
// ============================================================================
export function LabelSelect({
    value,
    onChange,
    options,
    className
}: {
    value: string;
    onChange: (value: string) => void;
    options: readonly { value: string; label: string }[];
    className?: string;
}) {
    const store = useSelectStore({ value, setValue: onChange });
    const selectedOption = options.find(opt => opt.value === value);

    return (
        <SelectProvider store={store}>
            <AriaSelect
                className={cn(
                    'flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700',
                    'shadow-sm hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500',
                    className
                )}
            >
                {selectedOption?.label ?? 'Select'}
            </AriaSelect>
            <SelectPopover gutter={4} sameWidth className="z-50 rounded-lg border border-slate-200 bg-white shadow-lg">
                {options.map(opt => (
                    <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 data-[active-item]:bg-slate-100"
                    >
                        {opt.label}
                    </SelectItem>
                ))}
            </SelectPopover>
        </SelectProvider>
    );
}
