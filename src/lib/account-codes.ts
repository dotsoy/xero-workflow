/**
 * Predefined Xero Account Codes
 */

export interface AccountCode {
    code: string;
    name: string;
    category: string;
    description?: string;
}

export const COMMON_ACCOUNT_CODES: AccountCode[] = [
    // Revenue
    { code: '200', name: 'Sales', category: 'Revenue', description: 'General sales revenue' },
    { code: '260', name: 'Other Revenue', category: 'Revenue' },

    // Expenses
    { code: '400', name: 'Advertising', category: 'Expense', description: 'Marketing and advertising costs' },
    { code: '404', name: 'Bank Fees', category: 'Expense' },
    { code: '408', name: 'Cleaning', category: 'Expense' },
    { code: '412', name: 'Consulting & Accounting', category: 'Expense' },
    { code: '416', name: 'Depreciation', category: 'Expense' },
    { code: '420', name: 'Entertainment', category: 'Expense' },
    { code: '425', name: 'Freight & Courier', category: 'Expense' },
    { code: '429', name: 'General Expenses', category: 'Expense' },
    { code: '433', name: 'Insurance', category: 'Expense' },
    { code: '437', name: 'Interest Expense', category: 'Expense' },
    { code: '441', name: 'Legal Expenses', category: 'Expense' },
    { code: '445', name: 'Light, Power, Heating', category: 'Expense', description: 'Utilities' },
    { code: '449', name: 'Motor Vehicle Expenses', category: 'Expense' },
    { code: '453', name: 'Office Expenses', category: 'Expense' },
    { code: '461', name: 'Printing & Stationery', category: 'Expense' },
    { code: '469', name: 'Rent', category: 'Expense' },
    { code: '473', name: 'Repairs & Maintenance', category: 'Expense' },
    { code: '477', name: 'Salaries', category: 'Expense' },
    { code: '478', name: 'Wages', category: 'Expense' },
    { code: '485', name: 'Subscriptions', category: 'Expense', description: 'Software subscriptions, memberships' },
    { code: '489', name: 'Telephone & Internet', category: 'Expense' },
    { code: '493', name: 'Travel - National', category: 'Expense' },
    { code: '494', name: 'Travel - International', category: 'Expense' },

    // Assets
    { code: '090', name: 'Computer Equipment', category: 'Asset' },
    { code: '091', name: 'Office Equipment', category: 'Asset' },

    // Liabilities
    { code: '820', name: 'GST', category: 'Liability', description: 'Goods and Services Tax' },
    { code: '825', name: 'VAT', category: 'Liability', description: 'Value Added Tax' },
];

/**
 * Storage for custom and recently used account codes
 */
const CUSTOM_CODES_KEY = 'custom_account_codes';
const RECENT_CODES_KEY = 'recent_account_codes';

export const accountCodes = {
    /**
     * Get all account codes (common + custom)
     */
    async getAll(): Promise<AccountCode[]> {
        const custom = await this.getCustomCodes();
        return [...COMMON_ACCOUNT_CODES, ...custom];
    },

    /**
     * Get custom account codes
     */
    async getCustomCodes(): Promise<AccountCode[]> {
        const result = await chrome.storage.local.get(CUSTOM_CODES_KEY);
        return (result[CUSTOM_CODES_KEY] as AccountCode[]) || [];
    },

    /**
     * Add custom account code
     */
    async addCustomCode(code: AccountCode): Promise<void> {
        const custom = await this.getCustomCodes();
        const exists = custom.find(c => c.code === code.code);

        if (!exists) {
            custom.push(code);
            await chrome.storage.local.set({ [CUSTOM_CODES_KEY]: custom });
        }
    },

    /**
     * Get recently used account codes
     */
    async getRecentCodes(): Promise<string[]> {
        const result = await chrome.storage.local.get(RECENT_CODES_KEY);
        return (result[RECENT_CODES_KEY] as string[]) || [];
    },

    /**
     * Add to recently used
     */
    async addRecentCode(code: string): Promise<void> {
        const recent = await this.getRecentCodes();

        // Remove if already exists
        const filtered = recent.filter(c => c !== code);

        // Add to front
        filtered.unshift(code);

        // Keep only last 10
        const updated = filtered.slice(0, 10);

        await chrome.storage.local.set({ [RECENT_CODES_KEY]: updated });
    },

    /**
     * Search account codes
     */
    async search(query: string): Promise<AccountCode[]> {
        const all = await this.getAll();
        const lowerQuery = query.toLowerCase();

        return all.filter(code =>
            code.code.toLowerCase().includes(lowerQuery) ||
            code.name.toLowerCase().includes(lowerQuery) ||
            code.category.toLowerCase().includes(lowerQuery) ||
            code.description?.toLowerCase().includes(lowerQuery)
        );
    },

    /**
     * Suggest account code based on vendor name
     */
    async suggestForVendor(vendorName: string): Promise<AccountCode | null> {
        const lower = vendorName.toLowerCase();

        // Simple keyword matching
        const suggestions: { [key: string]: string } = {
            'aws': '485', // Subscriptions
            'amazon web services': '485',
            'google': '485',
            'microsoft': '485',
            'adobe': '485',
            'uber': '449', // Motor Vehicle
            'lyft': '449',
            'fedex': '425', // Freight
            'ups': '425',
            'dhl': '425',
            'hotel': '493', // Travel
            'airline': '494',
            'restaurant': '420', // Entertainment
            'office depot': '453', // Office Expenses
            'staples': '453',
            'electricity': '445', // Utilities
            'gas': '445',
            'water': '445',
            'internet': '489', // Telephone & Internet
            'phone': '489',
            'insurance': '433',
        };

        for (const [keyword, code] of Object.entries(suggestions)) {
            if (lower.includes(keyword)) {
                const accountCode = COMMON_ACCOUNT_CODES.find(c => c.code === code);
                if (accountCode) return accountCode;
            }
        }

        return null;
    }
};
