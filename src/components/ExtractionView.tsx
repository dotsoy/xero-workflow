import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { FileText, Download, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { AccountCodeSelector } from '@/components/AccountCodeSelector';
import { useToast } from '@/components/ui/Toast';
import { extractGmailContent, validateGmailContent } from '@/lib/gmail-parser';
import { extractBillData } from '@/lib/llm';
import { storage } from '@/lib/storage';
import { generateXeroCSV, downloadCSV } from '@/lib/csv';
import { validateBill, validateExtraction } from '@/lib/validation';
import { generateId, formatCurrency } from '@/lib/utils';
import type { XeroBill } from '@/lib/types';

export function ExtractionView() {
    const [extractedBill, setExtractedBill] = useState<XeroBill | null>(null);
    const [accountCode, setAccountCode] = useState('');
    const { showToast } = useToast();

    const extractMutation = useMutation({
        mutationFn: async () => {
            // Get current Gmail tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (!tab.id) throw new Error('No active tab');

            // Extract email content using improved parser
            const gmailContent = await extractGmailContent(tab.id);

            // Validate extracted content
            const contentValidation = validateGmailContent(gmailContent);
            if (!contentValidation.valid) {
                throw new Error(`Failed to extract email: ${contentValidation.errors.join(', ')}`);
            }

            if (gmailContent.isThread) {
                showToast('info', 'Email thread detected. Extracting from most recent message.');
            }

            // Extract bill data using LLM
            const extracted = await extractBillData(gmailContent.emailBody);

            // Validate extraction
            const extractionValidation = validateExtraction(extracted);
            if (!extractionValidation.valid) {
                throw new Error(`Extraction failed: ${extractionValidation.errors.map(e => e.message).join(', ')}`);
            }

            // Show warnings if any
            if (extractionValidation.warnings.length > 0) {
                extractionValidation.warnings.forEach(w => {
                    showToast('warning', w.message, 5000);
                });
            }

            const bill: XeroBill = {
                id: generateId(),
                ...extracted,
                status: 'extracted',
                createdAt: new Date().toISOString(),
                emailSubject: gmailContent.subject,
                emailFrom: gmailContent.from
            };

            setExtractedBill(bill);
            showToast('success', 'Bill extracted successfully!');
            return bill;
        },
        onError: (error: Error) => {
            showToast('error', error.message);
        }
    });

    const saveMutation = useMutation({
        mutationFn: async () => {
            if (!extractedBill) return;

            const billToSave = {
                ...extractedBill,
                accountCode: accountCode || undefined,
                status: 'draft' as const
            };

            // Validate before saving
            const validation = validateBill(billToSave);
            if (!validation.valid) {
                throw new Error(`Validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
            }

            await storage.saveBill(billToSave);
            showToast('success', 'Bill saved as draft');
            return billToSave;
        },
        onSuccess: () => {
            setExtractedBill(null);
            setAccountCode('');
        },
        onError: (error: Error) => {
            showToast('error', error.message);
        }
    });

    const handleExport = () => {
        if (!extractedBill) return;

        const billToExport = {
            ...extractedBill,
            accountCode: accountCode || undefined,
            status: 'exported' as const
        };

        // Validate before export
        const validation = validateBill(billToExport);
        if (!validation.valid) {
            showToast('error', `Cannot export: ${validation.errors.map(e => e.message).join(', ')}`);
            return;
        }

        if (validation.warnings.length > 0) {
            validation.warnings.forEach(w => {
                showToast('warning', w.message, 4000);
            });
        }

        const csv = generateXeroCSV([billToExport]);
        downloadCSV(csv, `xero-bill-${billToExport.invoiceNumber}.csv`);

        storage.saveBill(billToExport);
        showToast('success', 'CSV exported successfully!');

        setExtractedBill(null);
        setAccountCode('');
    };

    if (extractMutation.isPending) {
        return (
            <div className="p-8">
                <LoadingSpinner />
                <p className="text-center text-sm text-gray-600 mt-4">
                    Extracting bill data...
                </p>
            </div>
        );
    }

    if (!extractedBill) {
        return (
            <div className="p-4">
                <Button onClick={() => extractMutation.mutate()} className="w-full">
                    <FileText className="h-4 w-4 mr-2" />
                    Extract Bill from Current Email
                </Button>
                <p className="text-xs text-gray-500 mt-2 text-center">
                    Open an invoice email in Gmail, then click to extract
                </p>
            </div>
        );
    }

    // Calculate average confidence
    const avgConfidence = extractedBill.confidence
        ? Math.round(Object.values(extractedBill.confidence).reduce((a: number, b: number) => a + b, 0) / Object.keys(extractedBill.confidence).length)
        : 0;

    const lowConfidenceFields = extractedBill.confidence
        ? Object.entries(extractedBill.confidence).filter(([_, score]) => (score as number) < 70)
        : [];

    return (
        <div className="p-4 space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-md p-3">
                <p className="text-sm text-green-800 font-medium">✓ Bill Extracted Successfully</p>
                {avgConfidence > 0 && (
                    <p className="text-xs text-green-700 mt-1">
                        Confidence: {avgConfidence}%
                    </p>
                )}
            </div>

            {lowConfidenceFields.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 flex gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 flex-shrink-0 mt-0.5" />
                    <div className="text-xs text-yellow-800">
                        <p className="font-medium">Low confidence detected:</p>
                        <p>{lowConfidenceFields.map(([field]) => field).join(', ')}</p>
                        <p className="mt-1">Please review these fields carefully.</p>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="font-medium text-gray-700">Vendor:</div>
                    <div>{extractedBill.contactName}</div>

                    <div className="font-medium text-gray-700">Invoice #:</div>
                    <div>{extractedBill.invoiceNumber}</div>

                    <div className="font-medium text-gray-700">Date:</div>
                    <div>{extractedBill.date}</div>

                    <div className="font-medium text-gray-700">Amount:</div>
                    <div className="font-semibold">
                        {formatCurrency(extractedBill.total, extractedBill.currencyCode)}
                    </div>
                </div>

                <div>
                    <div className="font-medium text-gray-700 text-sm mb-1">Description:</div>
                    <div className="text-sm text-gray-600">{extractedBill.description}</div>
                </div>

                <AccountCodeSelector
                    value={accountCode}
                    onChange={setAccountCode}
                    vendorName={extractedBill.contactName}
                />
            </div>

            <div className="flex gap-2">
                <Button
                    onClick={handleExport}
                    disabled={!accountCode.trim()}
                    className="flex-1"
                >
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                </Button>
                <Button
                    onClick={() => saveMutation.mutate()}
                    variant="outline"
                    disabled={saveMutation.isPending}
                >
                    Save Draft
                </Button>
            </div>
        </div>
    );
}
