import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/Toast';
import { extractGmailContent, validateGmailContent } from '@/lib/gmail-parser';
import type { GmailContent } from '@/lib/gmail-parser';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';
import { cn, formatCurrency } from '@/lib/utils';
import type { ExtractionResult } from '@/lib/types';

export function ExtractionView() {
    const [extractedBill, setExtractedBill] = useState<ExtractionResult | null>(null);
    const [gmailContent, setGmailContent] = useState<GmailContent | null>(null);
    const { showToast } = useToast();

    const extractMutation = useMutation({
        mutationFn: async () => {
            console.log('[GmailToXero] [Extraction] Mutation started: attempting to extract bill from current email');

            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            console.log('[GmailToXero] [Extraction] chrome.tabs.query result', tab);

            if (!tab || !tab.id) {
                console.error('[GmailToXero] [Extraction] No active tab found');
                throw new Error('No active tab');
            }

            // Extract email content from the current Gmail page
            const gmail = await extractGmailContent(tab.id);
            console.log('[GmailToXero] [Extraction] Gmail content extracted', {
                hasBody: !!gmail.emailBody,
                bodyLength: gmail.emailBody?.length || 0,
                subjectPreview: gmail.subject?.slice(0, 80),
                fromPreview: gmail.from?.slice(0, 80),
                isThread: gmail.isThread
            });

            const contentValidation = validateGmailContent(gmail);
            console.log('[GmailToXero] [Extraction] Gmail content validation result', contentValidation);
            if (!contentValidation.valid) {
                console.warn('[GmailToXero] [Extraction] Gmail content validation failed', contentValidation);
                throw new Error(`Failed to extract email: ${contentValidation.errors.join(', ')}`);
            }

            if (gmail.isThread) {
                console.log('[GmailToXero] [Extraction] Email thread detected, using most recent message');
                showToast('info', 'Email thread detected. Extracting from most recent message.');
            }

            // Call LLM to extract structured bill fields
            console.log(
                '[GmailToXero] [Extraction] Calling extractBillData with email body length',
                gmail.emailBody.length
            );
            const extracted = await extractBillData(gmail.emailBody);
            console.log('[GmailToXero] [Extraction] Raw extraction result from LLM', extracted);

            const extractionValidation = validateExtraction(extracted);
            console.log('[GmailToXero] [Extraction] Extraction validation result', extractionValidation);
            if (!extractionValidation.valid) {
                console.warn('[GmailToXero] [Extraction] Extraction validation failed', extractionValidation);
                throw new Error(
                    `Extraction failed: ${extractionValidation.errors.map(e => e.message).join(', ')}`
                );
            }

            // Surface warnings via toast but do not block display
            if (extractionValidation.warnings.length > 0) {
                extractionValidation.warnings.forEach(w => {
                    console.warn('[GmailToXero] [Extraction] Extraction warning', w);
                    showToast('warning', w.message, 5000);
                });
            }

            console.log('[GmailToXero] [Extraction] Final extraction result (normalized)', extracted);

            setGmailContent(gmail);
            setExtractedBill(extracted);
            showToast('success', 'Bill extracted successfully!');

            return extracted;
        },
        onError: (error: Error) => {
            console.error('[GmailToXero] [Extraction] Mutation error', error);
            showToast('error', error.message);
        }
    });

    // Automatically extract from the current Gmail email when the component mounts
    useEffect(() => {
        extractMutation.mutate();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Loading state
    if (extractMutation.isPending) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-slate-50 px-4">
                <LoadingSpinner />
                <p className="mt-4 text-center text-sm text-gray-600">
                    Parsing bill data from the current Gmail email...
                </p>
            </div>
        );
    }

    // Initial state while we do not yet have an extracted bill
    if (!extractedBill) {
        return (
            <div className="h-full flex items-center justify-center bg-slate-50 px-4">
                <p className="text-sm text-gray-600 text-center">
                    Trying to extract bill fields from the current Gmail email. Please make sure a
                    bill email is open and wait a moment.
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
                    <div className="flex h-7 w-7 items-center justify-center rounded-md border border-sky-100 bg-sky-50">
                        <FileSpreadsheet className="h-4 w-4 text-sky-600" />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">Xero Bill Preview</span>
                        <span className="text-[11px] text-gray-500">
                            Automatically extracted from the current Gmail email into Xero CSV fields
                        </span>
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
                {/* Status and warnings */}
                <div className="space-y-2">
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2">
                        <p className="text-xs font-semibold text-emerald-800">Bill extracted successfully</p>
                        <p className="mt-0.5 text-[11px] text-emerald-700">
                            We parsed the current Gmail email into a bill that can be imported into Xero.
                            Please quickly review the key details below.
                        </p>
                    </div>

                    {lowConfidenceFields.length > 0 && (
                        <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
                            <div className="text-xs text-amber-800">
                                <p className="font-semibold">
                                    The following fields have low confidence. Please double-check:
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
                        {gmailContent?.subject && (
                            <p
                                className="max-w-[55%] truncate text-[11px] text-gray-500"
                                title={gmailContent.subject}
                            >
                                {gmailContent.subject}
                            </p>
                        )}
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
                                <h2 className="text-xs font-semibold text-gray-900">Xero CSV fields preview</h2>
                                <p className="text-[11px] text-gray-500">
                                    * indicates fields required by Xero. [required] means the current value is
                                    empty.
                                </p>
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
