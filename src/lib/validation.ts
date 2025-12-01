import type { XeroBill, ExtractionResult } from './types';

/**
 * Validation result
 */
export interface ValidationResult {
    valid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}

export interface ValidationError {
    field: string;
    message: string;
}

export interface ValidationWarning {
    field: string;
    message: string;
}

/**
 * Validate bill data before export
 */
export function validateBill(bill: Partial<XeroBill>): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Required fields
    if (!bill.contactName || bill.contactName.trim().length === 0) {
        errors.push({ field: 'contactName', message: 'Vendor name is required' });
    }

    if (!bill.invoiceNumber || bill.invoiceNumber.trim().length === 0) {
        errors.push({ field: 'invoiceNumber', message: 'Invoice number is required' });
    }

    if (!bill.date) {
        errors.push({ field: 'date', message: 'Invoice date is required' });
    } else if (!isValidDate(bill.date)) {
        errors.push({ field: 'date', message: 'Invalid date format (use YYYY-MM-DD)' });
    }

    if (bill.total === undefined || bill.total === null) {
        errors.push({ field: 'total', message: 'Total amount is required' });
    } else if (bill.total <= 0) {
        errors.push({ field: 'total', message: 'Total amount must be greater than 0' });
    } else if (bill.total > 1000000) {
        warnings.push({ field: 'total', message: 'Amount seems unusually high' });
    }

    if (!bill.currencyCode) {
        errors.push({ field: 'currencyCode', message: 'Currency code is required' });
    } else if (!isValidCurrencyCode(bill.currencyCode)) {
        errors.push({ field: 'currencyCode', message: 'Invalid currency code' });
    }

    // Optional but recommended
    if (!bill.accountCode) {
        warnings.push({ field: 'accountCode', message: 'Account code is recommended for Xero import' });
    }

    if (!bill.description || bill.description.trim().length === 0) {
        warnings.push({ field: 'description', message: 'Description is recommended' });
    }

    // Date logic validation
    if (bill.date && bill.dueDate) {
        if (!isValidDate(bill.dueDate)) {
            errors.push({ field: 'dueDate', message: 'Invalid due date format (use YYYY-MM-DD)' });
        } else if (new Date(bill.dueDate) < new Date(bill.date)) {
            errors.push({ field: 'dueDate', message: 'Due date cannot be before invoice date' });
        }
    }

    // Tax validation
    if (bill.taxAmount !== undefined && bill.taxAmount !== null) {
        if (bill.taxAmount < 0) {
            errors.push({ field: 'taxAmount', message: 'Tax amount cannot be negative' });
        }
        if (bill.taxAmount > bill.total!) {
            errors.push({ field: 'taxAmount', message: 'Tax amount cannot exceed total amount' });
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * Validate extraction result
 */
export function validateExtraction(result: ExtractionResult): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Check confidence scores
    if (result.confidence) {
        const lowConfidenceFields = Object.entries(result.confidence)
            .filter(([_, score]) => score < 50)
            .map(([field]) => field);

        if (lowConfidenceFields.length > 0) {
            warnings.push({
                field: 'confidence',
                message: `Low confidence for: ${lowConfidenceFields.join(', ')}`
            });
        }
    }

    // Basic field validation
    if (!result.contactName) {
        errors.push({ field: 'contactName', message: 'Failed to extract vendor name' });
    }

    if (!result.invoiceNumber) {
        errors.push({ field: 'invoiceNumber', message: 'Failed to extract invoice number' });
    }

    if (!result.total || result.total <= 0) {
        errors.push({ field: 'total', message: 'Failed to extract valid amount' });
    }

	    // Soft validation for additional Xero CSV required fields - use warnings so user can still see partial results
	    if (!result.date) {
	        warnings.push({ field: 'date', message: 'Invoice date is missing; required for Xero CSV import' });
	    }

	    if (!result.dueDate) {
	        warnings.push({ field: 'dueDate', message: 'Due date is missing; required for Xero CSV import' });
	    }

	    if (!result.quantity || result.quantity <= 0) {
	        warnings.push({ field: 'quantity', message: 'Quantity is missing or invalid; Xero requires a positive quantity' });
	    }

	    if (!result.unitAmount || result.unitAmount <= 0) {
	        warnings.push({ field: 'unitAmount', message: 'Unit amount is missing or invalid; Xero requires a positive unit amount' });
	    }

	    if (!result.accountCode) {
	        warnings.push({ field: 'accountCode', message: 'Account code is missing; this field is required in the Xero CSV template' });
	    }

	    if (!result.taxType) {
	        warnings.push({ field: 'taxType', message: 'Tax type is missing; this field is required in the Xero CSV template' });
	    }

    return {
        valid: errors.length === 0,
        errors,
        warnings
    };
}

/**
 * Validate date string (YYYY-MM-DD format)
 */
function isValidDate(dateString: string): boolean {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(dateString)) return false;

    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date.getTime());
}

/**
 * Validate currency code (ISO 4217)
 */
function isValidCurrencyCode(code: string): boolean {
    const validCodes = [
        'USD', 'EUR', 'GBP', 'JPY', 'CNY', 'AUD', 'CAD', 'CHF', 'HKD', 'SGD',
        'SEK', 'NOK', 'NZD', 'KRW', 'MXN', 'INR', 'RUB', 'BRL', 'ZAR', 'TRY'
    ];
    return validCodes.includes(code.toUpperCase());
}

/**
 * Get field-specific validation message
 */
export function getFieldValidationMessage(field: string, value: any): string | null {
    switch (field) {
        case 'contactName':
            if (!value || value.trim().length === 0) return 'Vendor name is required';
            if (value.length > 100) return 'Vendor name is too long';
            return null;

        case 'invoiceNumber':
            if (!value || value.trim().length === 0) return 'Invoice number is required';
            if (value.length > 50) return 'Invoice number is too long';
            return null;

        case 'total':
            if (value === undefined || value === null) return 'Amount is required';
            if (isNaN(value)) return 'Amount must be a number';
            if (value <= 0) return 'Amount must be greater than 0';
            return null;

        case 'accountCode':
            if (value && value.length > 20) return 'Account code is too long';
            return null;

        default:
            return null;
    }
}
