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
            <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-[#FAFBFC]">
                <Card className="max-w-md animate-scale-in">
                    <CardContent className="flex flex-col items-center py-12">
                        <LoadingSpinner size="lg" className="mb-6" />
                        <h3 className="text-lg font-semibold text-[#253858] mb-2">Extracting Bill Data</h3>
                        <p className="text-sm text-[#505F79] text-center">
                            Analyzing email content and identifying bill fields...
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (error) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-[#FAFBFC]">
                <Card className="max-w-md animate-scale-in">
                    <CardContent className="flex flex-col items-center py-12">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#FFEBE6] mb-6">
                            <AlertTriangle className="h-7 w-7 text-[#DE350B]" />
                        </div>
                        <h3 className="text-lg font-semibold text-[#253858] mb-2">Extraction Failed</h3>
                        <p className="text-sm text-[#505F79] text-center mb-6">
                            {error.message}
                        </p>
                        <div className="flex gap-3">
                            <Button variant="default" onClick={onBack}>
                                Go Back
                            </Button>
                            <Button variant="primary" onClick={onRetry}>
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
            <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-[#FAFBFC]">
                <p className="text-[#505F79]">No bill selected or extraction pending.</p>
                <Button variant="default" onClick={onBack} className="mt-4">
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
        <div className="h-full flex flex-col bg-[#FAFBFC]">
            {/* Header */}
            <div className="sticky top-0 z-10 border-b border-[#DFE1E6] bg-white px-6 py-4 flex items-center gap-3">
                <Button variant="subtle" size="md" onClick={onBack}>
                    <ArrowLeft className="h-4 w-4" />
                </Button>
                <div className="flex-1">
                    <h2 className="text-lg font-semibold text-[#253858] leading-none">Bill Details</h2>
                    {lowConfidenceFields.length > 0 && (
                        <p className="text-xs text-[#FF991F] mt-1.5 font-medium flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Low confidence on {lowConfidenceFields.length} fields
                        </p>
                    )}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* Email Attachments */}
                {gmailContent && gmailContent.attachments.length > 0 && (
                    <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#7A869A] mb-3 px-1">
                            Attachments
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            {gmailContent.attachments.map(att => (
                                <div key={att.id} className="flex items-center gap-3 p-3 rounded-lg border border-[#DFE1E6] bg-white">
                                    <div className="h-10 w-10 rounded bg-[#FFEBE6] flex items-center justify-center shrink-0">
                                        <span className="text-xs font-bold text-[#DE350B]">PDF</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-[#253858] truncate">{att.filename}</p>
                                        <p className="text-xs text-[#7A869A]">{(att.size / 1024).toFixed(0)} KB</p>
                                    </div>
                                    <Button size="md" variant="subtle" onClick={() => onDownloadPdf(att.id, att.filename)}>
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
                        <div className="flex items-center gap-3 mb-2">
                            <div className="h-10 w-10 rounded-lg bg-[#DEEBFF] flex items-center justify-center">
                                <FileSpreadsheet className="h-5 w-5 text-[#0052CC]" />
                            </div>
                            <h3 className="text-base font-semibold text-[#253858]">Bill Overview</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <label className="text-xs font-semibold text-[#7A869A] block mb-1.5">Vendor</label>
                                <div className="font-medium text-[#253858]">{bill.contactName}</div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-[#7A869A] block mb-1.5">Total</label>
                                <div className="font-semibold text-[#253858]">
                                    {formatCurrency(bill.total, bill.currencyCode)}
                                </div>
                            </div>
                        </div>
                        <div className="pt-4 border-t border-[#EBECF0]">
                            <label className="text-xs font-semibold text-[#7A869A] block mb-1.5">Description</label>
                            <div className="text-sm text-[#505F79] leading-relaxed">{bill.description}</div>
                        </div>
                    </CardContent>
                </Card>

                {/* Editable Fields Card */}
                <Card>
                    <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-semibold text-[#253858]">Required Fields</h3>
                            <Badge variant={missingRequiredCount === 0 ? 'success' : 'moved'}>
                                {missingRequiredCount === 0 ? 'Ready' : `${filledRequiredCount}/${totalRequiredCount}`}
                            </Badge>
                        </div>

                        <div className="space-y-3">
                            {REQUIRED_FIELD_CONFIG.map(field => {
                                const value = (bill as any)[field.key];
                                const filled = isRequiredFieldFilled(field.key, bill);
                                return (
                                    <div key={field.key as string}>
                                        <div className="flex justify-between mb-1.5">
                                            <label className="text-xs font-semibold text-[#505F79]">{field.label}</label>
                                            {!filled && <span className="text-xs text-[#DE350B] font-semibold">Required</span>}
                                        </div>
                                        <input
                                            type={field.type === 'number' ? 'number' : 'text'}
                                            value={value ?? ''}
                                            onChange={e => handleRequiredFieldChange(field.key, e.target.value)}
                                            className={cn(
                                                "w-full rounded border text-sm px-3 py-2 outline-none transition-all",
                                                "focus:ring-2 focus:ring-offset-1",
                                                filled
                                                    ? "border-[#DFE1E6] bg-[#FAFBFC] focus:border-[#0052CC] focus:ring-[#0052CC] text-[#253858]"
                                                    : "border-[#FF5630] bg-[#FFEBE6] focus:border-[#DE350B] focus:ring-[#DE350B] text-[#BF2600]"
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
                    <CardContent className="space-y-4">
                        <h3 className="text-base font-semibold text-[#253858]">Export to Xero</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <Button variant="default" onClick={() => handleCopyCsv('header')} className="w-full">
                                {copiedField === 'header' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                Copy Header
                            </Button>
                            <Button variant="primary" onClick={() => handleCopyCsv('row')} className="w-full">
                                {copiedField === 'row' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                Copy Row Data
                            </Button>
                        </div>
                        <p className="text-xs text-[#7A869A] text-center leading-relaxed">
                            Copy header once, then copy row data for each bill to your CSV file.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
