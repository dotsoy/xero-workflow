import { forwardRef } from 'react';
import {
    Dialog as AriaDialog,
    DialogHeading as AriaDialogHeading,
    DialogDescription as AriaDialogDescription,
    DialogDismiss as AriaDialogDismiss,
    DialogProvider,
    useDialogStore,
} from '@ariakit/react';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

export interface DialogProps {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
    const store = useDialogStore({
        open,
        setOpen: onOpenChange,
    });

    return <DialogProvider store={store}>{children}</DialogProvider>;
}

export interface DialogContentProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
}

export const DialogContent = forwardRef<HTMLDivElement, DialogContentProps>(
    ({ className, children, ...props }, ref) => {
        return (
            <AriaDialog
                ref={ref}
                backdrop={
                    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in" />
                }
                className={cn(
                    'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
                    'w-full max-w-lg max-h-[85vh] overflow-auto',
                    'rounded-xl border border-slate-200 bg-white shadow-xl',
                    'animate-scale-in',
                    'focus:outline-none',
                    className
                )}
                {...props}
            >
                {children}
            </AriaDialog>
        );
    }
);

DialogContent.displayName = 'DialogContent';

export interface DialogHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}

export function DialogHeader({ className, ...props }: DialogHeaderProps) {
    return (
        <div
            className={cn(
                'flex items-start justify-between gap-4 p-6 pb-4',
                className
            )}
            {...props}
        />
    );
}

export interface DialogTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export const DialogTitle = forwardRef<HTMLHeadingElement, DialogTitleProps>(
    ({ className, ...props }, ref) => {
        return (
            <AriaDialogHeading
                ref={ref}
                className={cn(
                    'text-lg font-semibold text-slate-900',
                    className
                )}
                {...props}
            />
        );
    }
);

DialogTitle.displayName = 'DialogTitle';

export interface DialogDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export const DialogDescription = forwardRef<HTMLParagraphElement, DialogDescriptionProps>(
    ({ className, ...props }, ref) => {
        return (
            <AriaDialogDescription
                ref={ref}
                className={cn('text-sm text-slate-500 mt-1', className)}
                {...props}
            />
        );
    }
);

DialogDescription.displayName = 'DialogDescription';

export interface DialogBodyProps extends React.HTMLAttributes<HTMLDivElement> {}

export function DialogBody({ className, ...props }: DialogBodyProps) {
    return <div className={cn('px-6 py-4', className)} {...props} />;
}

export interface DialogFooterProps extends React.HTMLAttributes<HTMLDivElement> {}

export function DialogFooter({ className, ...props }: DialogFooterProps) {
    return (
        <div
            className={cn(
                'flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100',
                className
            )}
            {...props}
        />
    );
}

export interface DialogCloseProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {}

export const DialogClose = forwardRef<HTMLButtonElement, DialogCloseProps>(
    ({ className, children, ...props }, ref) => {
        return (
            <AriaDialogDismiss
                ref={ref}
                className={cn(
                    'rounded-full p-1.5 text-slate-400 transition-colors',
                    'hover:bg-slate-100 hover:text-slate-600',
                    'focus:outline-none focus:ring-2 focus:ring-blue-500',
                    className
                )}
                {...props}
            >
                {children ?? <X className="h-5 w-5" />}
            </AriaDialogDismiss>
        );
    }
);

DialogClose.displayName = 'DialogClose';

