import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { FileText, Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { extractBillData } from '@/lib/llm';
import { storage } from '@/lib/storage';
import { generateXeroCSV, downloadCSV } from '@/lib/csv';
import { generateId, formatCurrency } from '@/lib/utils';
import type { XeroBill } from '@/lib/types';

export function ExtractionView() {
    const [extractedBill, setExtractedBill] = useState<XeroBill | null>(null);
    const [accountCode, setAccountCode] = useState('');

    const extractMutation = useMutation({
        mutationFn: async () => {
            // Get current Gmail message content
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            if (!tab.id) throw new Error('No active tab');

            const result = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: () => {
                    // Extract email content from Gmail DOM
                    const emailBody = document.querySelector('[data-message-id] .a3s')?.textContent || '';
                    const subject = document.querySelector('h2.hP')?.textContent || '';
                    const from = document.querySelector('[email]')?.getAttribute('email') || '';
                    return { emailBody, subject, from };
                }
            });

            const { emailBody, subject, from } = result[0]?.result || { emailBody: '', subject: '', from: '' };

            if (!emailBody) {
                throw new Error('Could not extract email content');
            }

            const extracted = await extractBillData(emailBody);

            const bill: XeroBill = {
                id: generateId(),
                ...extracted,
                status: 'extracted',
                createdAt: new Date().toISOString(),
                emailSubject: subject,
                emailFrom: from
            };

            setExtractedBill(bill);
            return bill;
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

            await storage.saveBill(billToSave);
            return billToSave;
        },
        onSuccess: () => {
            setExtractedBill(null);
            setAccountCode('');
        }
    });

    const handleExport = () => {
        if (!extractedBill) return;

        const billToExport = {
            ...extractedBill,
            accountCode: accountCode || undefined,
            status: 'exported' as const
        };

        const csv = generateXeroCSV([billToExport]);
        downloadCSV(csv, `xero-bill-${billToExport.invoiceNumber}.csv`);

        storage.saveBill(billToExport);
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

    if (extractMutation.isError) {
        return (
            <div className="p-4">
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                    <p className="text-sm text-red-800">
                        {(extractMutation.error as Error).message}
                    </p>
                </div>
                <Button onClick={() => extractMutation.reset()} className="mt-4 w-full">
                    Try Again
                </Button>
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
            </div>
        );
    }

    return (
        <div className="p-4 space-y-4">
            <div className="bg-green-50 border border-green-200 rounded-md p-3">
                <p className="text-sm text-green-800 font-medium">✓ Bill Extracted Successfully</p>
            </div>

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

                <Input
                    label="Account Code (Required for Xero)"
                    value={accountCode}
                    onChange={(e) => setAccountCode(e.target.value)}
                    placeholder="e.g., 400"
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
