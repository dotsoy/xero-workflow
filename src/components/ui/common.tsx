import {
    Button as AriaButton,
    Select as AriaSelect,
    SelectItem,
    SelectPopover,
    SelectProvider,
    useSelectStore,
} from '@ariakit/react';
import { cn } from '@/lib/utils';

// ============================================================================
// Button - Atlassian Design System inspired
// ============================================================================
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'default' | 'subtle' | 'link' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    appearance?: 'default' | 'primary' | 'subtle' | 'link' | 'danger';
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
                'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded font-medium',
                'transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                'disabled:pointer-events-none disabled:opacity-50',
                // Primary (Atlassian Blue)
                variant === 'primary' && [
                    'bg-[#0052CC] text-white shadow-sm',
                    'hover:bg-[#0747A6] active:bg-[#0065FF]',
                    'focus-visible:ring-[#0052CC]'
                ],
                // Default (Neutral)
                variant === 'default' && [
                    'bg-[#FAFBFC] text-[#253858] border border-[#DFE1E6]',
                    'hover:bg-[#EBECF0] active:bg-[#DFE1E6]',
                    'focus-visible:ring-[#0052CC]'
                ],
                // Subtle (Ghost)
                variant === 'subtle' && [
                    'bg-transparent text-[#505F79]',
                    'hover:bg-[#EBECF0] active:bg-[#DFE1E6]',
                    'focus-visible:ring-[#0052CC]'
                ],
                // Link
                variant === 'link' && [
                    'bg-transparent text-[#0052CC] underline-offset-4',
                    'hover:underline hover:text-[#0747A6]',
                    'focus-visible:ring-[#0052CC]'
                ],
                // Danger
                variant === 'danger' && [
                    'bg-[#DE350B] text-white shadow-sm',
                    'hover:bg-[#BF2600] active:bg-[#FF5630]',
                    'focus-visible:ring-[#DE350B]'
                ],
                // Sizes
                size === 'sm' && 'h-8 px-3 text-xs',
                size === 'md' && 'h-9 px-4 text-sm',
                size === 'lg' && 'h-11 px-6 text-base',
                className
            )}
            {...props}
        >
            {children}
        </AriaButton>
    );
}

// ============================================================================
// Cards - Atlassian inspired
// ============================================================================
export function Card({ children, className, onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
    return (
        <div
            className={cn(
                'rounded-lg border border-[#DFE1E6] bg-white',
                'shadow-[0_1px_1px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]',
                onClick && 'cursor-pointer transition-all hover:shadow-[0_4px_8px_-2px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]',
                className
            )}
            onClick={onClick}
        >
            {children}
        </div>
    );
}

export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('px-6 py-4 border-b border-[#EBECF0]', className)}>{children}</div>;
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return <h3 className={cn('text-base font-semibold text-[#253858]', className)}>{children}</h3>;
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('px-6 py-4', className)}>{children}</div>;
}

// ============================================================================
// Badge - Atlassian Lozenge inspired
// ============================================================================
export function Badge({
    children,
    className,
    variant = 'default'
}: {
    children: React.ReactNode;
    className?: string;
    variant?: 'default' | 'success' | 'removed' | 'inprogress' | 'new' | 'moved';
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide',
                variant === 'default' && 'bg-[#DFE1E6] text-[#505F79]',
                variant === 'success' && 'bg-[#E3FCEF] text-[#006644]',
                variant === 'removed' && 'bg-[#FFEBE6] text-[#BF2600]',
                variant === 'inprogress' && 'bg-[#DEEBFF] text-[#0747A6]',
                variant === 'new' && 'bg-[#EAE6FF] text-[#403294]',
                variant === 'moved' && 'bg-[#FFF0D6] text-[#974F0C]',
                className
            )}
        >
            {children}
        </span>
    );
}

// ============================================================================
// Loading Spinner - Atlassian inspired
// ============================================================================
export function LoadingSpinner({ size = 'md', label, className }: { size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }) {
    const sizeClasses = {
        sm: 'h-4 w-4 border-2',
        md: 'h-6 w-6 border-2',
        lg: 'h-10 w-10 border-[3px]'
    };
    return (
        <div className={cn('flex flex-col items-center gap-3', className)}>
            <div
                className={cn(
                    'animate-spin rounded-full border-[#DFE1E6] border-t-[#0052CC]',
                    sizeClasses[size]
                )}
            />
            {label && <span className="text-sm text-[#505F79] font-medium">{label}</span>}
        </div>
    );
}

// ============================================================================
// Select - Atlassian inspired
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
                    'flex items-center justify-between rounded border border-[#DFE1E6] bg-[#FAFBFC] px-3 text-sm font-medium text-[#253858]',
                    'hover:bg-[#EBECF0] focus:outline-none focus:ring-2 focus:ring-[#0052CC] focus:ring-offset-1',
                    'transition-colors duration-150',
                    className
                )}
            >
                {selectedOption?.label ?? 'Select'}
            </AriaSelect>
            <SelectPopover
                gutter={4}
                sameWidth
                className="z-50 rounded-lg border border-[#DFE1E6] bg-white shadow-[0_8px_16px_-4px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)] overflow-hidden"
            >
                {options.map(opt => (
                    <SelectItem
                        key={opt.value}
                        value={opt.value}
                        className="px-4 py-2 text-sm text-[#253858] cursor-pointer hover:bg-[#DEEBFF] data-[active-item]:bg-[#DEEBFF] transition-colors"
                    >
                        {opt.label}
                    </SelectItem>
                ))}
            </SelectPopover>
        </SelectProvider>
    );
}
