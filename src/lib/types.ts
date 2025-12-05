// Xero Bill Data Structure
export interface XeroBill {
	id: string;
	contactName: string;
	date: string; // ISO format (InvoiceDate)
	dueDate?: string;
	invoiceNumber: string;
	reference?: string;
	total: number;
	currencyCode: string;
	taxAmount?: number;
	description: string;
	accountCode?: string;
	taxType?: string;

	// Additional Xero CSV fields (mostly optional on the bill object)
	emailAddress?: string;
	poAddressLine1?: string;
	poAddressLine2?: string;
	poAddressLine3?: string;
	poAddressLine4?: string;
	poCity?: string;
	poRegion?: string;
	poPostalCode?: string;
	poCountry?: string;
	inventoryItemCode?: string;
	quantity?: number;
	unitAmount?: number;
	trackingName1?: string;
	trackingOption1?: string;
	trackingName2?: string;
	trackingOption2?: string;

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
	// Core bill fields (map directly to required Xero CSV columns)
	contactName: string; // *ContactName
	date: string; // *InvoiceDate (YYYY-MM-DD)
	dueDate?: string; // *DueDate (YYYY-MM-DD)
	invoiceNumber: string; // *InvoiceNumber
	reference?: string;
	total: number; // Total (numeric)
	currencyCode: string; // Currency (ISO code)
	taxAmount?: number; // TaxAmount
	description: string; // Description

	// Contact & address fields
	emailAddress?: string; // EmailAddress
	poAddressLine1?: string; // POAddressLine1
	poAddressLine2?: string;
	poAddressLine3?: string;
	poAddressLine4?: string;
	poCity?: string;
	poRegion?: string;
	poPostalCode?: string;
	poCountry?: string;

	// Line item & coding fields (single summary line for now)
	inventoryItemCode?: string; // InventoryItemCode
	quantity?: number; // *Quantity
	unitAmount?: number; // *UnitAmount
	accountCode?: string; // *AccountCode
	taxType?: string; // *TaxType

	// Tracking fields
	trackingName1?: string;
	trackingOption1?: string;
	trackingName2?: string;
	trackingOption2?: string;

	confidence?: {
		[key: string]: number; // 0-100 confidence score for each field
	};
}
