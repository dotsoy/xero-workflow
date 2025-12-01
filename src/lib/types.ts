// Xero Bill Data Structure
export interface XeroBill {
    id: string;
    contactName: string;
    date: string; // ISO format
    dueDate?: string;
    invoiceNumber: string;
    reference?: string;
    total: number;
    currencyCode: string;
    taxAmount?: number;
    description: string;
    accountCode?: string;
    taxType?: string;
    status: 'draft' | 'extracted' | 'exported';
    createdAt: string;
    emailSubject?: string;
    emailFrom?: string;
    confidence?: {
        [key: string]: number;
    };
}

// LLM Extraction Result
export interface ExtractionResult {
    contactName: string;
    date: string;
    dueDate?: string;
    invoiceNumber: string;
    reference?: string;
    total: number;
    currencyCode: string;
    taxAmount?: number;
    description: string;
    confidence?: {
        [key: string]: number; // 0-100 confidence score for each field
    };
}
