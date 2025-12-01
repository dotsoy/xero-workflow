import type { ExtractionResult } from './types';

const SETTINGS_KEY = 'llm_settings';

export interface LLMSettings {
    apiKey: string;
    provider: 'openai' | 'gemini';
}

export const llmSettings = {
    async get(): Promise<LLMSettings | null> {
        const result = await chrome.storage.local.get(SETTINGS_KEY);
        return (result[SETTINGS_KEY] as LLMSettings) || null;
    },

    async set(settings: LLMSettings): Promise<void> {
        await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    }
};

const EXTRACTION_PROMPT = `You are an AI assistant that extracts billing information from emails.

Extract the following fields from the email content and provide a confidence score (0-100) for each field:

REQUIRED FIELDS:
- contactName: The vendor/sender name (e.g., "Amazon Web Services", "Uber", "Adobe")
- date: Invoice date in ISO format YYYY-MM-DD
- invoiceNumber: Invoice/bill number (e.g., "INV-2024-001", "123456")
- total: Total amount as a number (no currency symbols)
- currencyCode: ISO currency code (USD, EUR, GBP, CNY, AUD, etc.)
- description: Brief description of the service/product

OPTIONAL FIELDS:
- dueDate: Payment due date in ISO format YYYY-MM-DD
- reference: PO number or reference
- taxAmount: Tax amount as a number

EXAMPLES:

Example 1 - AWS Invoice:
Email: "Your AWS invoice for December 2024 is ready. Invoice #123456789 for $1,234.56 USD. Due date: Jan 15, 2025."
Output:
{
  "contactName": "Amazon Web Services",
  "date": "2024-12-01",
  "invoiceNumber": "123456789",
  "total": 1234.56,
  "currencyCode": "USD",
  "dueDate": "2025-01-15",
  "description": "AWS cloud services - December 2024",
  "confidence": {
    "contactName": 100,
    "date": 90,
    "invoiceNumber": 100,
    "total": 100,
    "currencyCode": 100,
    "dueDate": 100,
    "description": 80
  }
}

Example 2 - Generic Invoice:
Email: "Invoice from Acme Corp. Invoice No: AC-2024-567. Amount: €500.00. Date: 2024-11-20."
Output:
{
  "contactName": "Acme Corp",
  "date": "2024-11-20",
  "invoiceNumber": "AC-2024-567",
  "total": 500.00,
  "currencyCode": "EUR",
  "description": "Services from Acme Corp",
  "confidence": {
    "contactName": 100,
    "date": 100,
    "invoiceNumber": 100,
    "total": 100,
    "currencyCode": 100,
    "description": 60
  }
}

INSTRUCTIONS:
1. Return ONLY a valid JSON object with the extracted fields
2. Include a "confidence" object with scores (0-100) for each extracted field
3. If a field cannot be found, omit it from the response
4. Use today's date if invoice date is unclear (but set low confidence)
5. For contactName, extract the company/vendor name, not individual person names
6. Ensure all amounts are numbers without currency symbols
7. Description should be concise (max 100 characters)

Return the JSON now:`;

export async function extractBillData(emailContent: string): Promise<ExtractionResult> {
    const settings = await llmSettings.get();

    if (!settings) {
        throw new Error('LLM API key not configured. Please set it in the extension settings.');
    }

    if (settings.provider === 'openai') {
        return extractWithOpenAI(emailContent, settings.apiKey);
    } else {
        return extractWithGemini(emailContent, settings.apiKey);
    }
}

async function extractWithOpenAI(content: string, apiKey: string): Promise<ExtractionResult> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: EXTRACTION_PROMPT },
                { role: 'user', content: content }
            ],
            response_format: { type: 'json_object' },
            temperature: 0
        })
    });

    if (!response.ok) {
        throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
}

async function extractWithGemini(content: string, apiKey: string): Promise<ExtractionResult> {
    const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: `${EXTRACTION_PROMPT}\n\nEmail content:\n${content}`
                    }]
                }],
                generationConfig: {
                    temperature: 0,
                    responseMimeType: 'application/json'
                }
            })
        }
    );

    if (!response.ok) {
        throw new Error(`Gemini API error: ${response.statusText}`);
    }

    const data = await response.json();
    const text = data.candidates[0].content.parts[0].text;
    return JSON.parse(text);
}
