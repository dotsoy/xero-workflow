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
Extract the following fields from the email content:
- contactName: The vendor/sender name
- date: Invoice date (ISO format YYYY-MM-DD)
- dueDate: Payment due date (ISO format YYYY-MM-DD, optional)
- invoiceNumber: Invoice/bill number
- reference: PO number or reference (optional)
- total: Total amount (number only, no currency symbol)
- currencyCode: Currency code (e.g., USD, CNY, AUD)
- taxAmount: Tax amount if specified (optional)
- description: Brief description of the service/product

Return ONLY a valid JSON object with these fields. If a field is not found, omit it or set to null.`;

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
