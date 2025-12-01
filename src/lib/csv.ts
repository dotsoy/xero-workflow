import type { XeroBill } from './types';

// Xero CSV format for importing bills
const CSV_HEADERS = [
    'ContactName',
    'InvoiceNumber',
    'InvoiceDate',
    'DueDate',
    'Total',
    'TaxAmount',
    'Description',
    'Reference',
    'Currency',
    'AccountCode',
    'TaxType'
];

export function generateXeroCSV(bills: XeroBill[]): string {
    const rows = [CSV_HEADERS.join(',')];

    for (const bill of bills) {
        const row = [
            escapeCSV(bill.contactName),
            escapeCSV(bill.invoiceNumber),
            escapeCSV(bill.date),
            escapeCSV(bill.dueDate || ''),
            bill.total.toFixed(2),
            bill.taxAmount?.toFixed(2) || '',
            escapeCSV(bill.description),
            escapeCSV(bill.reference || ''),
            bill.currencyCode,
            escapeCSV(bill.accountCode || ''),
            escapeCSV(bill.taxType || '')
        ];
        rows.push(row.join(','));
    }

    return rows.join('\n');
}

export function downloadCSV(csv: string, filename: string): void {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

function escapeCSV(value: string): string {
    if (!value) return '';

    // If value contains comma, quote, or newline, wrap in quotes and escape quotes
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
    }

    return value;
}
