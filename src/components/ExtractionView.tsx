import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/Toast';
import { extractGmailContent, validateGmailContent } from '@/lib/gmail-parser';
import type { GmailContent } from '@/lib/gmail-parser';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';
import { formatCurrency } from '@/lib/utils';
import type { ExtractionResult } from '@/lib/types';

export function ExtractionView() {
	    const [extractedBill, setExtractedBill] = useState<ExtractionResult | null>(null);
	    const [gmailContent, setGmailContent] = useState<GmailContent | null>(null);
	    const { showToast } = useToast();

    const extractMutation = useMutation({
        mutationFn: async () => {
            console.log('[GmailToXero] [Extraction] Mutation started: attempting to extract bill from current email');

            // Get current Gmail tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            console.log('[GmailToXero] [Extraction] chrome.tabs.query result', tab);

            if (!tab || !tab.id) {
                console.error('[GmailToXero] [Extraction] No active tab found');
                throw new Error('No active tab');
            }

            // Extract email content using improved parser
            const gmailContent = await extractGmailContent(tab.id);
            console.log('[GmailToXero] [Extraction] Gmail content extracted', {
                hasBody: !!gmailContent.emailBody,
                bodyLength: gmailContent.emailBody?.length || 0,
                subjectPreview: gmailContent.subject?.slice(0, 80),
                fromPreview: gmailContent.from?.slice(0, 80),
                isThread: gmailContent.isThread
            });

            // Validate extracted content
            const contentValidation = validateGmailContent(gmailContent);
            console.log('[GmailToXero] [Extraction] Gmail content validation result', contentValidation);
            if (!contentValidation.valid) {
                console.warn('[GmailToXero] [Extraction] Gmail content validation failed', contentValidation);
                throw new Error(`Failed to extract email: ${contentValidation.errors.join(', ')}`);
            }

            if (gmailContent.isThread) {
                console.log('[GmailToXero] [Extraction] Email thread detected, using most recent message');
                showToast('info', 'Email thread detected. Extracting from most recent message.');
            }

            // Extract bill data using LLM
            console.log('[GmailToXero] [Extraction] Calling extractBillData with email body length', gmailContent.emailBody.length);
            const extracted = await extractBillData(gmailContent.emailBody);
            console.log('[GmailToXero] [Extraction] Raw extraction result from LLM', extracted);

            // Validate extraction
            const extractionValidation = validateExtraction(extracted);
            console.log('[GmailToXero] [Extraction] Extraction validation result', extractionValidation);
            if (!extractionValidation.valid) {
                console.warn('[GmailToXero] [Extraction] Extraction validation failed', extractionValidation);
                throw new Error(`Extraction failed: ${extractionValidation.errors.map(e => e.message).join(', ')}`);
            }

	            // Show warnings if any
            if (extractionValidation.warnings.length > 0) {
                extractionValidation.warnings.forEach(w => {
                    console.warn('[GmailToXero] [Extraction] Extraction warning', w);
                    showToast('warning', w.message, 5000);
                });
            }

	            console.log('[GmailToXero] [Extraction] Final extraction result (normalized)', extracted);

	            setGmailContent(gmailContent);
	            setExtractedBill(extracted);
            showToast('success', 'Bill extracted successfully!');
	            return extracted;
        },
        onError: (error: Error) => {
            console.error('[GmailToXero] [Extraction] Mutation error', error);
            showToast('error', error.message);
        }
    });

	    // 组件加载时自动从当前 Gmail 邮件解析账单，无需用户点击按钮
	    useEffect(() => {
	        extractMutation.mutate();
	        // eslint-disable-next-line react-hooks/exhaustive-deps
	    }, []);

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
	                <p className="text-sm text-gray-600 text-center">
	                    正在尝试从当前 Gmail 邮件解析账单字段，请确保已经打开一封账单邮件。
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

	    // Xero CSV 字段预览（单行），直接使用 LLM 抽取的所有字段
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
	        { label: '*UnitAmount', value: extractedBill.unitAmount != null ? extractedBill.unitAmount.toFixed(2) : '' },
	        { label: '*AccountCode', value: extractedBill.accountCode ?? '' },
	        { label: '*TaxType', value: extractedBill.taxType ?? '' },
	        { label: 'TaxAmount', value: extractedBill.taxAmount != null ? extractedBill.taxAmount.toFixed(2) : '' },
	        { label: 'TrackingName1', value: extractedBill.trackingName1 ?? '' },
	        { label: 'TrackingOption1', value: extractedBill.trackingOption1 ?? '' },
	        { label: 'TrackingName2', value: extractedBill.trackingName2 ?? '' },
	        { label: 'TrackingOption2', value: extractedBill.trackingOption2 ?? '' },
	        { label: 'Currency', value: extractedBill.currencyCode },
	    ];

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

		            {/*  */}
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
		            </div>

		            {/* Xero CSV  */}
		            <div className="border-t border-gray-200 pt-3 mt-2">
		                <div className="font-medium text-gray-700 text-sm mb-2">Xero CSV </div>
		                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
		                    {csvPreviewFields.map(field => (
		                        <div key={field.label} className="flex justify-between gap-2">
		                            <span className="text-gray-600 whitespace-nowrap mr-2">
		                                {field.label}
		                            </span>
		                            <span className="text-gray-900 text-right break-all flex-1">
		                                {field.value || ''}
		                            </span>
		                        </div>
		                    ))}
		                </div>
		            </div>
        </div>
    );
}
