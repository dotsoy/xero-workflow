import type { ExtractionResult } from '@/lib/types'; // Assuming types are here
import type { GmailAPIContent } from '@/lib/gmail-api-parser'; // Assuming types
import { Card, CardContent, Button, Badge, LoadingSpinner } from './ui/common';
import { ArrowLeft, AlertTriangle, RefreshCw, FileSpreadsheet, Download, Copy, Check } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { useState } from 'react';

// ============================================================================
// Constants & Helpers
// ============================================================================

interface RequiredFieldConfig {
    key: keyof ExtractionResult;
    label: string;
    type: 'text' | 'number';
    placeholder?: string;
}

const REQUIRED_FIELD_CONFIG: RequiredFieldConfig[] = [
    { key: 'contactName', label: '*ContactName', type: 'text', placeholder: 'Vendor name' },
    { key: 'invoiceNumber', label: '*InvoiceNumber', type: 'text', placeholder: 'Invoice number' },
    { key: 'date', label: '*InvoiceDate', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'dueDate', label: '*DueDate', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'quantity', label: '*Quantity', type: 'number', placeholder: 'e.g. 1' },
    { key: 'unitAmount', label: '*UnitAmount', type: 'number', placeholder: 'e.g. 100.00' },
    { key: 'accountCode', label: '*AccountCode', type: 'text', placeholder: 'Xero account code' },
    { key: 'taxType', label: '*TaxType', type: 'text', placeholder: 'Xero tax type' }
];

function isRequiredFieldFilled(key: keyof ExtractionResult, bill: ExtractionResult): boolean {
    const value = (bill as any)[key];
    if (key === 'quantity' || key === 'unitAmount') {
        if (value === undefined || value === null) return false;
        const num = typeof value === 'number' ? value : Number(value);
        return !Number.isNaN(num) && num > 0;
    }
    if (typeof value === 'string') return value.trim().length > 0;
    return value !== undefined && value !== null;
}

function escapeCsv(value: string): string {
    if (!value) return '';
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
}

// ============================================================================
// Component
// ============================================================================

interface BillDetailsProps {
    isLoading: boolean;
    error: Error | null;
    bill: ExtractionResult | null;
    gmailContent: GmailAPIContent | null; // For attachments
    onUpdateBill: (bill: ExtractionResult) => void;
    onBack: () => void;
    onRetry: () => void;
    onDownloadPdf: (attachmentId: string, filename: string) => void;
}

export function BillDetails({
    isLoading,
    error,
    bill,
    gmailContent,
    onUpdateBill,
    onBack,
    onRetry,
    onDownloadPdf
}: BillDetailsProps) {
    const [copiedField, setCopiedField] = useState<string | null>(null);

    const handleRequiredFieldChange = (key: keyof ExtractionResult, value: string) => {
        if (!bill) return;
        const updated = { ...bill };
        if (key === 'quantity' || key === 'unitAmount' || key === 'total' || key === 'taxAmount') {
            const num = parseFloat(value);
            (updated as any)[key] = isNaN(num) ? undefined : num;
        } else {
            (updated as any)[key] = value;
        }
        onUpdateBill(updated);
    };

    const handleCopyCsv = async (type: 'header' | 'row') => {
        if (!bill) return;

        let textCallback = '';
        if (type === 'header') {
            textCallback = '*ContactName,EmailAddress,POAddressLine1,POAddressLine2,POAddressLine3,POAddressLine4,POCity,PORegion,POPostalCode,POCountry,*InvoiceNumber,Reference,*InvoiceDate,*DueDate,Total,InventoryItemCode,Description,*Quantity,*UnitAmount,Discount,*AccountCode,*TaxType,TaxAmount,TrackingName1,TrackingOption1,TrackingName2,TrackingOption2,Currency';
        } else {
            // Logic duplicated from ExtractionView... ideally this CSV generation should be a shared util.
            // I'll inline it for now to match current functionality, but refactor later.
            const fields = [
                bill.contactName, bill.emailAddress, bill.poAddressLine1, bill.poAddressLine2, bill.poAddressLine3, bill.poAddressLine4, bill.poCity, bill.poRegion, bill.poPostalCode, bill.poCountry,
                bill.invoiceNumber, bill.reference, bill.date, bill.dueDate, bill.total,
                bill.invoiceNumber, bill.reference, bill.date, bill.dueDate, bill.total,
                bill.inventoryItemCode, bill.description, bill.quantity, bill.unitAmount,
                bill.accountCode, bill.taxType, bill.taxAmount,
                bill.trackingName1, bill.trackingOption1, bill.trackingName2, bill.trackingOption2,
                bill.currencyCode
            ];
            textCallback = fields.map(f => escapeCsv(String(f ?? ''))).join(',');
        }

        try {
            await navigator.clipboard.writeText(textCallback);
            setCopiedField(type);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Failed to copy', err);
        }
    };

    if (isLoading) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <Card className="max-w-xs animate-scale-in">
                    <CardContent className="flex flex-col items-center py-8">
                        <LoadingSpinner size="lg" className="mb-4" />
                        <h3 className="text-base font-semibold text-slate-900 mb-2">Extracting Bill Data</h3>
                        <p className="text-sm text-slate-500 text-center">
                            Analyzing email content and identifying bill fields...
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <Card className="max-w-xs animate-scale-in">
                    <CardContent className="flex flex-col items-center py-8">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
                            <AlertTriangle className="h-6 w-6 text-red-600" />
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mb-2">Extraction Failed</h3>
                        <p className="text-sm text-slate-500 text-center mb-4">
                            {error.message}
                        </p>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={onBack}>
                                Go Back
                            </Button>
                            <Button onClick={onRetry}>
                                <RefreshCw className="h-4 w-4" />
                                Retry
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (!bill) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <p className="text-slate-500">No bill selected or extraction pending.</p>
                <Button variant="outline" onClick={onBack} className="mt-4">
                    Go Back
                </Button>
            </div>
        );
    }

    // Calculations for progress
    const totalRequiredCount = REQUIRED_FIELD_CONFIG.length;
    const filledRequiredCount = REQUIRED_FIELD_CONFIG.filter(f => isRequiredFieldFilled(f.key, bill)).length;
    const missingRequiredCount = totalRequiredCount - filledRequiredCount;

    // Low confidence fields
    const lowConfidenceFields = Object.entries(bill.confidence || {})
        .filter(([, score]) => typeof score === 'number' && score < 80);

    return (
        <div className="h-full flex flex-col bg-slate-50/50">
            {/* Header */}
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur-md px-4 py-3 flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={onBack}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="flex-1">
                    <h2 className="text-base font-semibold text-slate-900 leading-none">Bill Details</h2>
                    {lowConfidenceFields.length > 0 && (
                        <p className="text-[10px] text-amber-600 mt-1 font-medium flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Low confidence on {lowConfidenceFields.length} fields
                        </p>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Email Attachments */}
                {gmailContent && gmailContent.attachments.length > 0 && (
                    <div className="mb-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2 px-1">
                            Attachments
                        </h3>
                        <div className="grid grid-cols-2 gap-2">
                            {gmailContent.attachments.map(att => (
                                <div key={att.id} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-white shadow-sm">
                                    <div className="h-8 w-8 rounded bg-red-50 flex items-center justify-center shrink-0">
                                        <span className="text-[10px] font-bold text-red-600">PDF</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-medium text-slate-700 truncate">{att.filename}</p>
                                        <p className="text-[10px] text-slate-400">{(att.size / 1024).toFixed(0)} KB</p>
                                    </div>
                                    <Button size="icon" variant="ghost" onClick={() => onDownloadPdf(att.id, att.filename)}>
                                        <Download className="h-4 w-4" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Bill Overview Card */}
                <Card>
                    <CardContent className="space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="h-8 w-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                                <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                            </div>
                            <h3 className="font-semibold text-slate-900">Bill Overview</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">Vendor</label>
                                <div className="font-medium text-slate-900">{bill.contactName}</div>
                            </div>
                            <div>
                                <label className="text-xs text-slate-500 block mb-1">Total</label>
                                <div className="font-medium text-slate-900">
                                    {formatCurrency(bill.total, bill.currencyCode)}
                                </div>
                            </div>
                        </div>
                        <div className="pt-3 border-t border-slate-100">
                            <label className="text-xs text-slate-500 block mb-1">Description</label>
                            <div className="text-sm text-slate-700 leading-relaxed">{bill.description}</div>
                        </div>
                    </CardContent>
                </Card>

                {/* Editable Fields Card */}
                <Card>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-slate-900 text-sm">Required Fields</h3>
                            <Badge variant={missingRequiredCount === 0 ? 'success' : 'warning'}>
                                {missingRequiredCount === 0 ? 'Ready' : `${filledRequiredCount}/${totalRequiredCount} Filled`}
                            </Badge>
                        </div>

                        <div className="space-y-3">
                            {REQUIRED_FIELD_CONFIG.map(field => {
                                const value = (bill as any)[field.key];
                                const filled = isRequiredFieldFilled(field.key, bill);
                                return (
                                    <div key={field.key as string}>
                                        <div className="flex justify-between mb-1">
                                            <label className="text-xs font-medium text-slate-700">{field.label}</label>
                                            {!filled && <span className="text-[10px] text-red-500 font-medium">Required</span>}
                                        </div>
                                        <input
                                            type={field.type === 'number' ? 'number' : 'text'}
                                            value={value ?? ''}
                                            onChange={e => handleRequiredFieldChange(field.key, e.target.value)}
                                            className={cn(
                                                "w-full rounded-md border text-sm px-3 py-2 outline-none transition-all",
                                                filled ? "border-slate-200 focus:border-indigo-500" : "border-red-300 bg-red-50/50 focus:border-red-500"
                                            )}
                                            placeholder={field.placeholder}
                                        />
                                    </div>
                                )
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Export Section */}
                <Card>
                    <CardContent className="space-y-3">
                        <h3 className="font-semibold text-slate-900 text-sm">Export to Xero</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <Button variant="outline" onClick={() => handleCopyCsv('header')} className="w-full">
                                {copiedField === 'header' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                Copy Header
                            </Button>
                            <Button variant="default" onClick={() => handleCopyCsv('row')} className="w-full">
                                {copiedField === 'row' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                Copy Row Data
                            </Button>
                        </div>
                        <p className="text-xs text-slate-500 text-center">
                            Copy header once, then copy row data for each bill to your CSV file.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
