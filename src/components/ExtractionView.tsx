import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileSpreadsheet, Mail, ArrowLeft, Download, Loader2 } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/Toast';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';
import { cn, formatCurrency } from '@/lib/utils';
import type { ExtractionResult } from '@/lib/types';
import { gmailService, type GmailMessageSummary } from '@/services/gmail';
import { parseGmailMessage, type GmailAPIContent } from '@/lib/gmail-api-parser';

export function ExtractionView() {
    const [view, setView] = useState<'list' | 'detail'>('list');
    const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
    const [extractedBill, setExtractedBill] = useState<ExtractionResult | null>(null);
    const [gmailContent, setGmailContent] = useState<GmailAPIContent | null>(null);
    const { showToast } = useToast();

    // Query to list emails
    const {
        data: messages,
        isLoading: isLoadingMessages,
        error: listError,
        refetch: refetchMessages
    } = useQuery({
        queryKey: ['gmail-messages'],
        queryFn: async () => {
            try {
                return await gmailService.listMessages(10);
            } catch (error: any) {
                if (error.message?.includes('token') || error.message?.includes('Auth')) {
                    throw new Error('AUTH_REQUIRED');
                }
                throw error;
            }
        },
        retry: false
    });

    // Mutation to extract bill from a specific message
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
            <div className="h-full flex flex-col items-center justify-center bg-slate-50 px-6 text-center">
                <div className="mb-4 rounded-full bg-red-100 p-3">
                    <Mail className="h-6 w-6 text-red-600" />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-gray-900">Connect to Gmail</h3>
                <p className="mb-6 text-sm text-gray-600">
                    We need permission to access your emails to extract bill details.
                </p>
                <button
                    onClick={handleConnect}
                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                >
                    Connect Gmail
                </button>
            </div>
        );
    }

    // Render List View
    if (view === 'list') {
        return (
            <div className="h-full flex flex-col bg-slate-50">
                <div className="border-b bg-white px-4 py-3">
                    <h2 className="text-sm font-semibold text-gray-900">Recent Emails</h2>
                </div>

                {isLoadingMessages ? (
                    <div className="flex flex-1 items-center justify-center">
                        <LoadingSpinner />
                    </div>
                ) : (
                    <div className="flex-1 overflow-y-auto p-2 space-y-2">
                        {messages?.map((msg: GmailMessageSummary) => (
                            <div
                                key={msg.id}
                                onClick={() => handleSelectMessage(msg.id)}
                                className="cursor-pointer rounded-lg border border-gray-200 bg-white p-3 hover:border-blue-300 hover:shadow-sm transition-all"
                            >
                                <div className="mb-1 flex justify-between">
                                    <span className="font-medium text-gray-900 text-xs truncate max-w-[70%]">
                                        {msg.from}
                                    </span>
                                    <span className="text-[10px] text-gray-500">
                                        {new Date(Number(msg.internalDate)).toLocaleDateString()}
                                    </span>
                                </div>
                                <div className="text-sm font-medium text-gray-800 truncate mb-1">
                                    {msg.subject}
                                </div>
                                <div className="text-xs text-gray-500 truncate">
                                    {msg.snippet}
                                </div>
                            </div>
                        ))}
                        {messages?.length === 0 && (
                            <div className="text-center text-sm text-gray-500 mt-10">
                                No emails found.
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }

    // Render Detail/Extraction View
    if (extractMutation.isPending || !extractedBill) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-slate-50 px-4">
                <LoadingSpinner />
                <p className="mt-4 text-center text-sm text-gray-600">
                    Analyzing email and extracting bill data...
                </p>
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

    return (
        <div className="h-full flex flex-col bg-slate-50">
            {/* Header */}
            <div className="flex items-center justify-between border-b bg-white px-4 py-3">
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleBack}
                        className="p-1 hover:bg-slate-100 rounded-full transition-colors"
                        title="Back to list"
                    >
                        <ArrowLeft className="h-4 w-4 text-gray-600" />
                    </button>
                    <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">Bill Details</span>
                    </div>
                </div>
                {avgConfidence > 0 && (
                    <span className="inline-flex items-center rounded-full border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                        Avg confidence {avgConfidence}%
                    </span>
                )}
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
                <div className="space-y-2">
                    {lowConfidenceFields.length > 0 && (
                        <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
                            <div className="text-xs text-amber-800">
                                <p className="font-semibold">
                                    Low confidence fields:
                                </p>
                                <p className="mt-0.5 break-words">
                                    {lowConfidenceFields.map(([field]) => field).join(', ')}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Bill overview */}
                <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-900">
                            Bill overview
                        </h2>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                        <div className="text-gray-500">Vendor</div>
                        <div className="font-medium text-gray-900">{extractedBill.contactName}</div>

                        <div className="text-gray-500">Invoice #</div>
                        <div className="font-medium text-gray-900">{extractedBill.invoiceNumber}</div>

                        <div className="text-gray-500">Invoice Date</div>
                        <div className="text-gray-900">{extractedBill.date}</div>

                        <div className="text-gray-500">Amount</div>
                        <div className="font-semibold text-gray-900">
                            {formatCurrency(extractedBill.total, extractedBill.currencyCode)}
                        </div>
                    </div>

                    <div>
                        <div className="mb-1 text-[11px] font-medium text-gray-700">Description</div>
                        <p className="text-xs leading-snug text-gray-600">{extractedBill.description}</p>
                    </div>
                </section>

                {/* Xero CSV fields preview */}
                <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <div className="flex h-6 w-6 items-center justify-center rounded-full border border-sky-100 bg-sky-50">
                                <FileSpreadsheet className="h-3.5 w-3.5 text-sky-600" />
                            </div>
                            <div className="flex flex-col">
                                <h2 className="text-xs font-semibold text-gray-900">Xero CSV fields</h2>
                            </div>
                        </div>
                    </div>

                    <div className="mt-1 grid grid-cols-1 gap-y-1.5 text-[11px]">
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
                                    className="flex items-start justify-between gap-2 rounded-md px-2 py-1 hover:bg-slate-50"
                                >
                                    <span
                                        className={cn(
                                            'inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px]',
                                            isRequired
                                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                                : 'border-slate-200 bg-slate-50 text-slate-700'
                                        )}
                                    >
                                        {field.label}
                                    </span>
                                    <span
                                        className={cn(
                                            'flex-1 text-right break-all',
                                            isEmpty && isRequired && 'text-rose-600',
                                            isEmpty && !isRequired && 'text-slate-400'
                                        )}
                                    >
                                        {displayValue}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>
        </div>
    );
}
