import { useState, createContext, useContext, useCallback, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileSpreadsheet, Mail, ArrowLeft, Download, Inbox, RefreshCw, X, CheckCircle, AlertCircle, Info } from 'lucide-react';
import {
    Button as AriaButton,
    Select as AriaSelect,
    SelectItem,
    SelectPopover,
    SelectProvider,
    useSelectStore,
} from '@ariakit/react';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';

import { SettingsPanel } from './SettingsPanel';
import { cn, formatCurrency } from '@/lib/utils';
import type { ExtractionResult } from '@/lib/types';
import { gmailService, type GmailMessageSummary } from '@/services/gmail';
import { authService } from '@/services/auth';
import { parseGmailMessage, type GmailAPIContent } from '@/lib/gmail-api-parser';

// ============================================================================
// Toast Context (inline - Ariakit doesn't have Toast)
// ============================================================================
type ToastType = 'success' | 'error' | 'info' | 'warning';
interface ToastContextType {
    showToast: (type: ToastType, message: string, duration?: number) => void;
}
const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        // Return a no-op if not in provider (for standalone usage)
        return { showToast: () => { } };
    }
    return context;
}

interface ToastItem {
    id: string;
    type: ToastType;
    message: string;
    duration: number;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const showToast = useCallback((type: ToastType, message: string, duration = 4000) => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts(prev => [...prev, { id, type, message, duration }]);
        if (duration > 0) {
            setTimeout(() => {
                setToasts(prev => prev.filter(t => t.id !== id));
            }, duration);
        }
    }, []);

    const icons = {
        success: CheckCircle,
        error: AlertCircle,
        info: Info,
        warning: AlertTriangle
    };

    const styles = {
        success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        error: 'bg-red-50 border-red-200 text-red-900',
        info: 'bg-blue-50 border-blue-200 text-blue-900',
        warning: 'bg-amber-50 border-amber-200 text-amber-900'
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-3 max-w-sm pointer-events-none">
                {toasts.map(toast => {
                    const Icon = icons[toast.type];
                    return (
                        <div
                            key={toast.id}
                            className={cn(
                                'pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg',
                                styles[toast.type]
                            )}
                        >
                            <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" />
                            <p className="flex-1 text-sm font-medium">{toast.message}</p>
                            <button
                                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                                className="flex-shrink-0 rounded-md p-1 hover:bg-black/5"
                            >
                                <X className="h-4 w-4 opacity-60" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

// ============================================================================
// Inline UI Components using Ariakit + Tailwind
// ============================================================================

// Button component using Ariakit Button
function Button({
    children,
    className,
    variant = 'default',
    size = 'md',
    ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg' | 'icon';
}) {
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

// Card components (pure Tailwind)
function Card({ children, className, onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) {
    return (
        <div
            className={cn('rounded-xl border border-slate-200 bg-white shadow-sm', className)}
            onClick={onClick}
        >
            {children}
        </div>
    );
}

function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('p-4', className)}>{children}</div>;
}

// Badge component (pure Tailwind)
function Badge({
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

// Loading spinner (pure CSS)
function LoadingSpinner({ size = 'md', label, className }: { size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }) {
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

// Select component using Ariakit Select
function LabelSelect({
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

// ============================================================================
// Business logic types and constants
// ============================================================================

interface RequiredFieldConfig {
    key: keyof ExtractionResult;
    label: string;
    type: 'text' | 'number';
    placeholder?: string;
}

const REQUIRED_FIELD_CONFIG: RequiredFieldConfig[] = [
    { key: 'contactName', label: '*ContactName', type: 'text', placeholder: 'Vendor name' },
    {
        key: 'invoiceNumber',
        label: '*InvoiceNumber',
        type: 'text',
        placeholder: 'Invoice number'
    },
    { key: 'date', label: '*InvoiceDate', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'dueDate', label: '*DueDate', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'quantity', label: '*Quantity', type: 'number', placeholder: 'e.g. 1' },
    { key: 'unitAmount', label: '*UnitAmount', type: 'number', placeholder: 'e.g. 100.00' },
    {
        key: 'accountCode',
        label: '*AccountCode',
        type: 'text',
        placeholder: 'Xero account code'
    },
    { key: 'taxType', label: '*TaxType', type: 'text', placeholder: 'Xero tax type' }
];

function isRequiredFieldFilled(key: keyof ExtractionResult, bill: ExtractionResult): boolean {
    const value = (bill as any)[key];

    if (key === 'quantity' || key === 'unitAmount') {
        if (value === undefined || value === null) return false;
        const num = typeof value === 'number' ? value : Number(value);
        return !Number.isNaN(num) && num > 0;
    }

    if (typeof value === 'string') {
        return value.trim().length > 0;
    }

    return value !== undefined && value !== null;
}

function escapeCsv(value: string): string {
    if (!value) return '';

    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
    }

    return value;
}

const LABEL_FILTER_OPTIONS = [
    { value: 'ALL', label: 'All' },
    { value: 'INBOX', label: 'Inbox' },
    { value: 'UNREAD', label: 'Unread' },
    { value: 'STARRED', label: 'Starred' }
] as const;

type LabelFilterId = (typeof LABEL_FILTER_OPTIONS)[number]['value'];

export function ExtractionView() {
    const [view, setView] = useState<'list' | 'detail'>('list');
    const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
    const [extractedBill, setExtractedBill] = useState<ExtractionResult | null>(null);
    const [gmailContent, setGmailContent] = useState<GmailAPIContent | null>(null);
    const [labelFilter, setLabelFilter] = useState<LabelFilterId>('INBOX');
    const { showToast } = useToast();





    // Query to list emails
    const {
        data: messages,
        isLoading: isLoadingMessages,
        error: listError,
        refetch: refetchMessages
    } = useQuery({
        queryKey: ['gmail-messages', labelFilter],
        queryFn: async () => {
            try {
                const labels = labelFilter === 'ALL' ? undefined : [labelFilter];
                return await gmailService.listMessages(10, labels);
            } catch (error: any) {
                if (error.message?.includes('token') || error.message?.includes('Auth')) {
                    throw new Error('AUTH_REQUIRED');
                }
                throw error;
            }
        },
        retry: false
    });


    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');

        if (code) {
            console.log('[ExtractionView] Found OAuth code in URL, exchanging...');
            window.history.replaceState({}, document.title, window.location.pathname);

            authService.handleCallback(code)
                .then(() => {
                    showToast('success', 'Successfully connected to Gmail');
                    refetchMessages();
                })
                .catch(err => {
                    console.error('Auth callback error', err);
                    showToast('error', 'Authentication failed: ' + err.message);
                });
        }
    }, [refetchMessages, showToast]);


    const extractMutation = useMutation({
        mutationFn: async (messageId: string) => {
            console.log('[GmailToXero] [Extraction] Fetching message details for', messageId);

            const fullMessage = await gmailService.getMessageFull(messageId);
            const parsedContent = parseGmailMessage(fullMessage);

            console.log('[GmailToXero] [Extraction] Parsed content', {
                hasBody: !!parsedContent.emailBody,
                bodyLength: parsedContent.emailBody?.length || 0,
                attachments: parsedContent.attachments.length
            });

            setGmailContent(parsedContent);

            // Call LLM to extract structured bill fields
            console.log('[GmailToXero] [Extraction] Calling extractBillData');
            const extracted = await extractBillData(parsedContent.emailBody);

            const extractionValidation = validateExtraction(extracted);
            if (!extractionValidation.valid) {
                throw new Error(
                    `Extraction failed: ${extractionValidation.errors.map(e => e.message).join(', ')}`
                );
            }

            if (extractionValidation.warnings.length > 0) {
                extractionValidation.warnings.forEach(w => {
                    showToast('warning', w.message, 5000);
                });
            }

            setExtractedBill(extracted);
            return extracted;
        },
        onError: (error: Error) => {
            console.error('[GmailToXero] [Extraction] Error', error);
            showToast('error', error.message);
        }
    });

    const handleConnect = async () => {
        try {
            await gmailService.getAuthToken(true);
            refetchMessages();
        } catch (error: any) {
            showToast('error', 'Failed to connect to Gmail: ' + error.message);
        }
    };

    const handleSelectMessage = (messageId: string) => {
        setSelectedMessageId(messageId);
        setView('detail');
        extractMutation.mutate(messageId);
    };

    const handleBack = () => {
        setView('list');
        setSelectedMessageId(null);
        setExtractedBill(null);
        setGmailContent(null);
    };

    const handleDownloadPdf = async (attachmentId: string, filename: string) => {
        if (!selectedMessageId) return;
        try {
            const blob = await gmailService.getAttachment(selectedMessageId, attachmentId);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error: any) {
            showToast('error', 'Failed to download PDF: ' + error.message);
        }
    };

    // Render Auth Request
    if (listError?.message === 'AUTH_REQUIRED') {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 px-6 text-center">
                <Card className="max-w-xs animate-scale-in">
                    <CardContent className="flex flex-col items-center py-8">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-red-400 to-rose-500 shadow-lg shadow-red-200">
                            <Mail className="h-7 w-7 text-white" />
                        </div>
                        <h3 className="mb-2 text-lg font-semibold text-slate-900">Connect to Gmail</h3>
                        <p className="mb-6 text-sm text-slate-500">
                            We need permission to access your emails to extract bill details.
                        </p>
                        <Button onClick={handleConnect}>
                            Connect Gmail
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Render List View
    if (view === 'list') {
        return (
            <div className="h-full flex flex-col bg-gradient-to-b from-slate-50 to-slate-100">
                {/* Header */}
                <div className="border-b border-slate-200 bg-white/80 backdrop-blur-sm px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
                            <Inbox className="h-4 w-4 text-white" />
                        </div>
                        <h2 className="text-sm font-semibold text-slate-900">Recent Emails</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="relative z-50">
                            <SettingsPanel />
                        </div>
                        <LabelSelect
                            value={labelFilter}
                            onChange={(value: string) => setLabelFilter(value as LabelFilterId)}
                            options={LABEL_FILTER_OPTIONS}
                            className="h-8 w-24"
                        />
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => refetchMessages()}
                            title="Refresh"
                        >
                            <RefreshCw className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                {isLoadingMessages ? (
                    <div className="flex flex-1 items-center justify-center">
                        <LoadingSpinner label="Loading emails..." />
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-3 space-y-2">
                        {messages?.map((msg: GmailMessageSummary) => (
                            <Card
                                key={msg.id}
                                className="cursor-pointer hover:shadow-md hover:border-blue-300 transition-all duration-150 active:scale-[0.99]"
                                onClick={() => handleSelectMessage(msg.id)}
                            >
                                <CardContent className="p-3">
                                    <div className="mb-1.5 flex items-center justify-between gap-2">
                                        <span className="font-medium text-slate-900 text-xs truncate flex-1">
                                            {msg.from}
                                        </span>
                                        <Badge variant="outline" className="flex-shrink-0">
                                            {new Date(Number(msg.internalDate)).toLocaleDateString()}
                                        </Badge>
                                    </div>
                                    <div className="text-sm font-medium text-slate-800 truncate mb-1">
                                        {msg.subject}
                                    </div>
                                    <div className="text-xs text-slate-500 truncate">
                                        {msg.snippet}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                        {messages?.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 mb-3">
                                    <Mail className="h-6 w-6 text-slate-400" />
                                </div>
                                <p className="text-sm text-slate-500">No emails found for this filter.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }

    // Render Detail/Extraction View (loading / error state with back button)
    if (extractMutation.isPending || !extractedBill) {
        const isLoading = extractMutation.isPending;
        const hasError = extractMutation.isError;

        return (
            <div className="h-full flex flex-col bg-gradient-to-b from-slate-50 to-slate-100">
                <div className="flex items-center justify-between border-b border-slate-200 bg-white/80 backdrop-blur-sm px-4 py-3">
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleBack}
                            title="Back to list"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <span className="text-sm font-semibold text-slate-900">Bill Details</span>
                    </div>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center px-6">
                    {isLoading ? (
                        <Card className="max-w-xs animate-scale-in">
                            <CardContent className="flex flex-col items-center py-8">
                                <LoadingSpinner size="lg" className="mb-4" />
                                <h3 className="text-base font-semibold text-slate-900 mb-2">Extracting Bill Data</h3>
                                <p className="text-sm text-slate-500 text-center">
                                    Analyzing email content and identifying bill fields...
                                </p>
                                <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                                    <div className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                                    <span>This may take a few seconds</span>
                                </div>
                            </CardContent>
                        </Card>
                    ) : hasError ? (
                        <Card className="max-w-xs animate-scale-in">
                            <CardContent className="flex flex-col items-center py-8">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
                                    <AlertTriangle className="h-6 w-6 text-red-600" />
                                </div>
                                <h3 className="text-base font-semibold text-slate-900 mb-2">Extraction Failed</h3>
                                <p className="text-sm text-slate-500 text-center mb-4">
                                    {extractMutation.error?.message || 'Unable to extract bill data from this email.'}
                                </p>
                                <div className="flex gap-2">
                                    <Button variant="outline" onClick={handleBack}>
                                        Go Back
                                    </Button>
                                    <Button onClick={() => selectedMessageId && extractMutation.mutate(selectedMessageId)}>
                                        <RefreshCw className="h-4 w-4" />
                                        Retry
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ) : (
                        <Card className="max-w-xs">
                            <CardContent className="flex flex-col items-center py-8">
                                <p className="text-sm text-slate-500">No bill data available.</p>
                                <Button variant="outline" onClick={handleBack} className="mt-4">
                                    Go Back
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        );
    }

    // Average confidence
    const avgConfidence = extractedBill.confidence
        ? Math.round(
            Object.values(extractedBill.confidence).reduce((a: number, b: number) => a + b, 0) /
            Object.keys(extractedBill.confidence).length
        )
        : 0;

    const lowConfidenceFields = extractedBill.confidence
        ? Object.entries(extractedBill.confidence).filter(([_, score]) => (score as number) < 70)
        : [];

    // Xero CSV one-line preview using all fields from the LLM
    const csvPreviewFields = [
        { label: '*ContactName', value: extractedBill.contactName },
        { label: 'EmailAddress', value: extractedBill.emailAddress ?? gmailContent?.from ?? '' },
        { label: 'POAddressLine1', value: extractedBill.poAddressLine1 ?? '' },
        { label: 'POAddressLine2', value: extractedBill.poAddressLine2 ?? '' },
        { label: 'POAddressLine3', value: extractedBill.poAddressLine3 ?? '' },
        { label: 'POAddressLine4', value: extractedBill.poAddressLine4 ?? '' },
        { label: 'POCity', value: extractedBill.poCity ?? '' },
        { label: 'PORegion', value: extractedBill.poRegion ?? '' },
        { label: 'POPostalCode', value: extractedBill.poPostalCode ?? '' },
        { label: 'POCountry', value: extractedBill.poCountry ?? '' },
        { label: '*InvoiceNumber', value: extractedBill.invoiceNumber },
        { label: '*InvoiceDate', value: extractedBill.date },
        { label: '*DueDate', value: extractedBill.dueDate ?? '' },
        { label: 'Total', value: extractedBill.total.toFixed(2) },
        { label: 'InventoryItemCode', value: extractedBill.inventoryItemCode ?? '' },
        { label: 'Description', value: extractedBill.description },
        { label: '*Quantity', value: extractedBill.quantity != null ? String(extractedBill.quantity) : '' },
        {
            label: '*UnitAmount',
            value: extractedBill.unitAmount != null ? extractedBill.unitAmount.toFixed(2) : ''
        },
        { label: '*AccountCode', value: extractedBill.accountCode ?? '' },
        { label: '*TaxType', value: extractedBill.taxType ?? '' },
        {
            label: 'TaxAmount',
            value: extractedBill.taxAmount != null ? extractedBill.taxAmount.toFixed(2) : ''
        },
        { label: 'TrackingName1', value: extractedBill.trackingName1 ?? '' },
        { label: 'TrackingOption1', value: extractedBill.trackingOption1 ?? '' },
        { label: 'TrackingName2', value: extractedBill.trackingName2 ?? '' },
        { label: 'TrackingOption2', value: extractedBill.trackingOption2 ?? '' },
        { label: 'Currency', value: extractedBill.currencyCode }
    ];

    // Required-field completion stats (for UI and CSV copy gating)
    const totalRequiredCount = REQUIRED_FIELD_CONFIG.length;
    let filledRequiredCount = 0;
    for (const field of REQUIRED_FIELD_CONFIG) {
        if (isRequiredFieldFilled(field.key, extractedBill)) {
            filledRequiredCount += 1;
        }
    }
    const missingRequiredCount = totalRequiredCount - filledRequiredCount;

    // Raw CSV header & row preview (Xero import format, one line)
    const csvHeaderRow = csvPreviewFields.map(field => field.label.replace(/^\*/, '')).join(',');
    const csvRow = csvPreviewFields
        .map(field => {
            const rawValue = field.value ?? '';
            const isEmpty = rawValue === '' || rawValue === undefined || rawValue === null;
            const valueForCsv = isEmpty ? '' : String(rawValue);
            return escapeCsv(valueForCsv);
        })
        .join(',');

    const handleRequiredFieldChange = (key: keyof ExtractionResult, raw: string) => {
        setExtractedBill(prev => {
            if (!prev) return prev;
            const next: any = { ...prev };

            if (key === 'quantity' || key === 'unitAmount') {
                if (raw === '') {
                    next[key] = undefined;
                } else {
                    const num = Number(raw);
                    next[key] = Number.isNaN(num) ? undefined : num;
                }
            } else {
                next[key] = raw;
            }

            return next;
        });
    };

    const handleCopyCsv = async (mode: 'header' | 'row' | 'both') => {
        let text: string;
        if (mode === 'header') {
            text = csvHeaderRow;
        } else if (mode === 'row') {
            text = csvRow;
        } else {
            text = `${csvHeaderRow}\n${csvRow}`;
        }

        try {
            await navigator.clipboard.writeText(text);
            showToast('success', 'Copied CSV to clipboard');
        } catch (err) {
            console.error('[GmailToXero] [Extraction] Failed to copy CSV to clipboard', err);
            showToast('error', 'Failed to copy to clipboard. Please select and copy manually.');
        }
    };

    return (
        <div className="h-full flex flex-col bg-gradient-to-b from-slate-50 to-slate-100">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-white/80 backdrop-blur-sm px-4 py-3">
                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleBack}
                        title="Back to list"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600">
                            <FileSpreadsheet className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900">Bill Details</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {avgConfidence > 0 && (
                        <Badge variant={avgConfidence >= 80 ? 'success' : avgConfidence >= 60 ? 'warning' : 'error'}>
                            {avgConfidence}% confidence
                        </Badge>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => selectedMessageId && extractMutation.mutate(selectedMessageId)}
                        disabled={extractMutation.isPending}
                        title="Re-extract bill data"
                    >
                        <RefreshCw className={cn('h-4 w-4', extractMutation.isPending && 'animate-spin')} />
                        Re-extract
                    </Button>
                    <Button
                        size="sm"
                        onClick={() => handleCopyCsv('row')}
                        disabled={missingRequiredCount > 0}
                        title={
                            missingRequiredCount > 0
                                ? 'Fill all required fields before copying the CSV row'
                                : 'Copy CSV row to clipboard'
                        }
                    >
                        Copy CSV
                    </Button>
                </div>
            </div>

            {/* Main scrollable area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Attachments */}
                {gmailContent?.attachments && gmailContent.attachments.length > 0 && (
                    <section className="space-y-2">
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Attachments</h3>
                        <div className="grid gap-2">
                            {gmailContent.attachments.map(att => (
                                <div key={att.id} className="flex items-center justify-between rounded-md border border-gray-200 bg-white p-2">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded bg-red-50 text-red-600">
                                            <span className="text-[10px] font-bold">PDF</span>
                                        </div>
                                        <div className="flex flex-col overflow-hidden">
                                            <span className="truncate text-xs font-medium text-gray-900" title={att.filename}>
                                                {att.filename}
                                            </span>
                                            <span className="text-[10px] text-gray-500">
                                                {(att.size / 1024).toFixed(1)} KB
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleDownloadPdf(att.id, att.filename)}
                                        className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                                        title="Download PDF"
                                    >
                                        <Download className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Status and warnings */}
                {lowConfidenceFields.length > 0 && (
                    <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50">
                        <CardContent className="flex gap-3 py-3">
                            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-amber-100">
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-semibold text-amber-900">
                                    Low confidence fields detected
                                </p>
                                <p className="mt-1 text-xs text-amber-700">
                                    Please review these fields carefully:
                                </p>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {lowConfidenceFields.map(([field, score]) => (
                                        <Badge key={field} variant="warning" className="text-[10px]">
                                            {field}: {score as number}%
                                        </Badge>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Bill overview */}
                <Card>
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-100">
                                <FileSpreadsheet className="h-3.5 w-3.5 text-slate-600" />
                            </div>
                            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
                                Bill Overview
                            </h2>
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                            <div className="text-slate-500">Vendor</div>
                            <div className="font-medium text-slate-900">{extractedBill.contactName}</div>

                            <div className="text-slate-500">Invoice #</div>
                            <div className="font-medium text-slate-900">{extractedBill.invoiceNumber}</div>

                            <div className="text-slate-500">Invoice Date</div>
                            <div className="text-slate-900">{extractedBill.date}</div>

                            <div className="text-slate-500">Amount</div>
                            <div className="font-semibold text-slate-900">
                                {formatCurrency(extractedBill.total, extractedBill.currencyCode)}
                            </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                            <div className="mb-1 text-[11px] font-medium text-slate-600">Description</div>
                            <p className="text-xs leading-snug text-slate-700">{extractedBill.description}</p>
                        </div>
                    </CardContent>
                </Card>

                {/* Required Xero fields (editable) */}
                <Card>
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-900">
                                Required Xero Fields
                            </h2>
                            <Badge variant={missingRequiredCount === 0 ? 'success' : 'warning'}>
                                {missingRequiredCount === 0
                                    ? 'All fields filled'
                                    : `${filledRequiredCount}/${totalRequiredCount} filled`}
                            </Badge>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            These fields are required by Xero for CSV import. Adjust them before copying.
                        </p>

                        <div className="mt-2 space-y-3">
                            {REQUIRED_FIELD_CONFIG.map(field => {
                                const value = (extractedBill as any)[field.key];
                                const filled = isRequiredFieldFilled(field.key, extractedBill);
                                const confidence = extractedBill.confidence?.[field.key as keyof typeof extractedBill.confidence];
                                const isLowConfidence = typeof confidence === 'number' && confidence < 70;

                                return (
                                    <div key={field.key as string} className="space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-medium text-slate-700">
                                                {field.label}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                {isLowConfidence && (
                                                    <Badge variant="warning" className="text-[9px] px-1.5">
                                                        {confidence}%
                                                    </Badge>
                                                )}
                                                <Badge variant={filled ? 'success' : 'error'} className="text-[9px] px-1.5">
                                                    {filled ? 'OK' : 'Required'}
                                                </Badge>
                                            </div>
                                        </div>
                                        <input
                                            type={field.type === 'number' ? 'number' : 'text'}
                                            className={cn(
                                                'w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-900 shadow-sm transition-colors',
                                                'focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                                                isLowConfidence
                                                    ? 'border-amber-300 bg-amber-50/50'
                                                    : 'border-slate-200'
                                            )}
                                            value={value ?? ''}
                                            onChange={e => handleRequiredFieldChange(field.key, e.target.value)}
                                            placeholder={field.placeholder}
                                            inputMode={field.type === 'number' ? 'decimal' : 'text'}
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Xero CSV fields preview */}
                <Card>
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-100">
                                <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600" />
                            </div>
                            <h2 className="text-xs font-semibold text-slate-900">Xero CSV Fields</h2>
                        </div>

                        <div className="grid grid-cols-1 gap-y-1.5 text-[11px]">
                            {csvPreviewFields.map(field => {
                                const isRequired = field.label.startsWith('*');
                                const rawValue = field.value ?? '';
                                const isEmpty = rawValue === '' || rawValue === undefined || rawValue === null;

                                const displayValue = isEmpty
                                    ? isRequired
                                        ? '[required]'
                                        : '[empty]'
                                    : String(rawValue);

                                return (
                                    <div
                                        key={field.label}
                                        className="flex items-start justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50 transition-colors"
                                    >
                                        <Badge
                                            variant={isRequired ? 'error' : 'outline'}
                                            className="text-[9px] flex-shrink-0"
                                        >
                                            {field.label}
                                        </Badge>
                                        <span
                                            className={cn(
                                                'flex-1 text-right break-all text-slate-700',
                                                isEmpty && isRequired && 'text-rose-600 font-medium',
                                                isEmpty && !isRequired && 'text-slate-400'
                                            )}
                                        >
                                            {displayValue}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Raw CSV preview & copy */}
                <Card>
                    <CardContent className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h2 className="text-xs font-semibold text-slate-900">Raw CSV Preview</h2>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Header and row in Xero import format
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleCopyCsv('header')}
                                >
                                    Copy Header
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={() => handleCopyCsv('row')}
                                    disabled={missingRequiredCount > 0}
                                >
                                    Copy Row
                                </Button>
                            </div>
                        </div>

                        <div className="space-y-1 rounded-lg bg-slate-900 px-3 py-2.5 text-[11px] font-mono text-slate-50 overflow-hidden">
                            <div className="truncate text-slate-400" title={csvHeaderRow}>
                                {csvHeaderRow}
                            </div>
                            <div
                                className={cn('truncate', missingRequiredCount > 0 && 'opacity-60')}
                                title={csvRow}
                            >
                                {csvRow}
                            </div>
                            {missingRequiredCount > 0 && (
                                <p className="mt-2 text-[10px] text-amber-300 flex items-center gap-1.5">
                                    <AlertTriangle className="h-3 w-3" />
                                    {missingRequiredCount} required field{missingRequiredCount > 1 ? 's' : ''} missing
                                </p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
