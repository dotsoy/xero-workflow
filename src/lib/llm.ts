import { readTextFile, writeTextFile, exists } from '@tauri-apps/plugin-fs';
import { appDataDir, join } from '@tauri-apps/api/path';
import type { ExtractionResult } from './types';
import { OpenRouter } from '@openrouter/sdk';

const SETTINGS_FILE = 'llm_settings.json';

export interface LLMSettings {
    apiKey: string;
    provider: 'openai' | 'gemini' | 'openrouter';
    model?: string; // Optional: for OpenRouter model selection
}

async function getSettingsPath(): Promise<string> {
    const appDir = await appDataDir();
    return join(appDir, SETTINGS_FILE);
}

export const llmSettings = {
    async get(): Promise<LLMSettings | null> {
        try {
            const path = await getSettingsPath();
            if (!(await exists(path))) {
                return null;
            }
            const content = await readTextFile(path);
            return JSON.parse(content) as LLMSettings;
        } catch (error) {
            console.error('[LLM] Failed to read settings:', error);
            return null;
        }
    },

    async set(settings: LLMSettings): Promise<void> {
        const path = await getSettingsPath();
        await writeTextFile(path, JSON.stringify(settings, null, 2));
    }
};

export interface ApiKeyValidationResult {
    valid: boolean;
    error?: string;
    response?: string;  // Model's response content
    model?: string;     // Model used
    usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
}

/**
 * Create OpenRouter client instance
 */
function createOpenRouterClient(apiKey: string): OpenRouter {
    return new OpenRouter({
        apiKey
    });
}

/**
 * Validate OpenRouter API key by making a simple API call using official SDK
 */
export async function validateOpenRouterApiKey(
	apiKey: string,
	model: string = 'z-ai/glm-4.5-air:free'
): Promise<ApiKeyValidationResult> {
    try {
        console.log('[GmailToXero] [LLM] Validating OpenRouter API key', { model });
        const openrouter = createOpenRouterClient(apiKey);

        // 使用流式请求获取 usage 信息
        const stream = await openrouter.chat.send({
            model,
            messages: [
                { role: 'user', content: '请用中文简单回复"验证成功"' }
            ],
            stream: true,
            streamOptions: {
                includeUsage: true
            }
        });

        let responseContent = '';
        let usage: { promptTokens: number; completionTokens: number; totalTokens: number } | undefined;

        for await (const chunk of stream) {
            const content = chunk.choices[0]?.delta?.content;
            if (content) {
                responseContent += content;
            }
            // Usage 信息在最后一个 chunk 中
            if (chunk.usage) {
                usage = {
                    promptTokens: chunk.usage.promptTokens || 0,
                    completionTokens: chunk.usage.completionTokens || 0,
                    totalTokens: chunk.usage.totalTokens || 0
                };
            }
        }

        console.log('[GmailToXero] [LLM] OpenRouter API key validation succeeded', {
            model,
            hasResponse: !!responseContent,
            usage
        });

        return {
            valid: true,
            response: responseContent,
            model,
            usage
        };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';

        console.error('[GmailToXero] [LLM] OpenRouter API key validation failed', errorMessage);

        if (errorMessage.includes('401')) {
            return { valid: false, error: 'API Key 无效或已过期' };
        } else if (errorMessage.includes('402')) {
            return { valid: false, error: '账户余额不足' };
        } else if (errorMessage.includes('429')) {
            return { valid: false, error: '请求过于频繁，请稍后再试' };
        }

        return {
            valid: false,
            error: `验证失败: ${errorMessage}`
        };
    }
}

const EXTRACTION_PROMPT = `You are an AI assistant that extracts billing information for Xero "Import bills and credit notes" CSV from raw email text.

Map the email content to the following JSON schema (property names MUST match exactly):

REQUIRED FIELDS (must always be present, never null or empty):
- contactName: Supplier / vendor name, e.g. "Amazon Web Services", "Uber", "Adobe". (maps to *ContactName)
- date: Invoice date in ISO format YYYY-MM-DD. (maps to *InvoiceDate)
- dueDate: Payment due date in ISO format YYYY-MM-DD. (maps to *DueDate)
- invoiceNumber: Invoice or bill number, e.g. "INV-2024-001", "123456". (maps to *InvoiceNumber)
- total: Total amount for the bill as a number (no currency symbols or thousand separators). (maps to Total)
- currencyCode: ISO currency code, e.g. USD, EUR, GBP, CNY, AUD. (maps to Currency)
- description: Brief description of what this bill is for (max 100 characters). (maps to Description)
- quantity: Quantity for the main line item as a number. (maps to *Quantity)
- unitAmount: Unit price for the main line item as a number. (maps to *UnitAmount)
- accountCode: Xero account code that this bill should be coded to, for example "400" or "600". (maps to *AccountCode)
- taxType: Xero tax type code inferred from the email, for example "NONE", "INPUT", "INPUT2". (maps to *TaxType)

OPTIONAL FIELDS:
- reference: PO number or reference.
- taxAmount: Tax amount as a number. (maps to TaxAmount)
- emailAddress: Supplier email address (usually the "from" email address). (maps to EmailAddress)
- poAddressLine1, poAddressLine2, poAddressLine3, poAddressLine4: Postal address lines. (maps to POAddressLine1-4)
- poCity: City for postal address. (maps to POCity)
- poRegion: Region / state / province. (maps to PORegion)
- poPostalCode: Postal / ZIP code. (maps to POPostalCode)
- poCountry: Country name. (maps to POCountry)
- inventoryItemCode: Xero inventory item code if clearly mentioned. (maps to InventoryItemCode)
- trackingName1, trackingOption1, trackingName2, trackingOption2: Xero tracking categories and options.

NOTES:
- You are extracting a single bill (one invoice) from the email.
- If the email contains multiple line items, collapse them into a single summary line using:
  - quantity = total quantity,
  - unitAmount = total / quantity (best effort),
  - description = a short summary that covers the main items.
- All money amounts (total, taxAmount, unitAmount) must be numbers only, with a dot as decimal separator and no currency symbols (e.g. 1234.56).
- quantity can be a decimal number if needed.
- For accountCode and taxType, infer the most likely values from the vendor and description. If you are unsure, choose a reasonable generic value and set a low confidence.

EXAMPLES:

Example 1 - AWS Invoice:
Email: "Your AWS invoice for December 2024 is ready. Invoice #123456789 for $1,234.56 USD. Due date: Jan 15, 2025."
Output:
{
  "contactName": "Amazon Web Services",
  "date": "2024-12-01",
  "dueDate": "2025-01-15",
  "invoiceNumber": "123456789",
  "total": 1234.56,
  "currencyCode": "USD",
  "description": "AWS cloud services - December 2024",
  "quantity": 1,
  "unitAmount": 1234.56,
  "accountCode": "400",
  "taxType": "NONE",
  "confidence": {
    "contactName": 100,
    "date": 90,
    "dueDate": 100,
    "invoiceNumber": 100,
    "total": 100,
    "currencyCode": 100,
    "description": 80,
    "quantity": 90,
    "unitAmount": 90,
    "accountCode": 60,
    "taxType": 60
  }
}

Example 2 - Generic Invoice:
Email: "Invoice from Acme Corp. Invoice No: AC-2024-567. Amount: €500.00. Date: 2024-11-20."
Output:
{
  "contactName": "Acme Corp",
  "date": "2024-11-20",
  "dueDate": "2024-12-20",
  "invoiceNumber": "AC-2024-567",
  "total": 500.00,
  "currencyCode": "EUR",
  "description": "Services from Acme Corp",
  "quantity": 1,
  "unitAmount": 500.00,
  "accountCode": "400",
  "taxType": "NONE",
  "confidence": {
    "contactName": 100,
    "date": 100,
    "dueDate": 60,
    "invoiceNumber": 100,
    "total": 100,
    "currencyCode": 100,
    "description": 60,
    "quantity": 80,
    "unitAmount": 80,
    "accountCode": 50,
    "taxType": 50
  }
}

INSTRUCTIONS:
1. Return ONLY a valid JSON object with the extracted fields, no extra text.
2. The top-level JSON object must use exactly the property names listed above.
3. Include a "confidence" object with scores (0-100) for each extracted field you output (the examples only show some fields for brevity).
4. For REQUIRED fields you MUST always provide a value. If you are unsure, make your best guess from context and set a low confidence (e.g. 20-40).
5. For OPTIONAL fields, if a field cannot be found, simply omit it from the JSON.
6. Use today's date if invoice date is unclear (but set low confidence).
7. For contactName, extract the company/vendor name, not individual person names.
8. Make sure all amount fields are numbers without currency symbols or thousand separators.

Return the JSON now:`;

export async function extractBillData(emailContent: string): Promise<ExtractionResult> {
    const settings = await llmSettings.get();

    if (!settings) {
        throw new Error('LLM API key not configured. Please set it in the extension settings.');
    }

    console.log('[GmailToXero] [LLM] extractBillData called', {
        provider: settings.provider,
        model: settings.model
    });

    if (settings.provider === 'openai') {
        console.log('[GmailToXero] [LLM] Using OpenAI provider');
        return extractWithOpenAI(emailContent, settings.apiKey);
    } else if (settings.provider === 'openrouter') {
        console.log('[GmailToXero] [LLM] Using OpenRouter provider');
        return extractWithOpenRouter(emailContent, settings.apiKey, settings.model);
    } else {
        console.log('[GmailToXero] [LLM] Using Gemini provider');
        return extractWithGemini(emailContent, settings.apiKey);
    }
}

async function extractWithOpenAI(content: string, apiKey: string): Promise<ExtractionResult> {
    console.log('[GmailToXero] [LLM] Calling OpenAI chat.completions API');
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
        console.error('[GmailToXero] [LLM] OpenAI API error', response.status, response.statusText);
        throw new Error(`OpenAI API error: ${response.statusText}`);
    }

	    const data = await response.json();
	    return normalizeExtractionResult(JSON.parse(data.choices[0].message.content));
}

async function extractWithGemini(content: string, apiKey: string): Promise<ExtractionResult> {
    console.log('[GmailToXero] [LLM] Calling Gemini generateContent API');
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
        console.error('[GmailToXero] [LLM] Gemini API error', response.status, response.statusText);
        throw new Error(`Gemini API error: ${response.statusText}`);
    }

	    const data = await response.json();
	    const text = data.candidates[0].content.parts[0].text;
	    return normalizeExtractionResult(JSON.parse(text));
}

/**
 * Parse JSON from LLM response, handling various formats
 */
function parseJsonResponse(responseContent: string): ExtractionResult {
    // 尝试从响应中提取 JSON
    try {
        console.log('[GmailToXero] [LLM] parseJsonResponse called, attempting direct JSON.parse. Raw length:', responseContent.length);
        // 首先尝试直接解析
        return JSON.parse(responseContent);
    } catch {
        // 尝试从 markdown code block 中提取 JSON
        const jsonMatch = responseContent.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
            console.log('[GmailToXero] [LLM] Parsing JSON from markdown code block');
            return JSON.parse(jsonMatch[1].trim());
        }
        // 尝试找到第一个 { 和最后一个 } 之间的内容
        const start = responseContent.indexOf('{');
        const end = responseContent.lastIndexOf('}');
        if (start !== -1 && end !== -1) {
            console.log('[GmailToXero] [LLM] Parsing JSON from first/last curly braces region');
            return JSON.parse(responseContent.slice(start, end + 1));
        }
        console.error('[GmailToXero] [LLM] Failed to parse JSON from LLM response. First 1000 chars:', responseContent.slice(0, 1000));
        throw new Error('无法解析模型返回的 JSON 数据');
    }
}

/**
 * Normalize LLM extraction result to ensure correct types and formats
 */
function normalizeExtractionResult(raw: any): ExtractionResult {
	    const result: any = { ...raw };

	    const normalizeNumber = (value: any): number | undefined => {
	        if (value === undefined || value === null) return undefined;
	        if (typeof value === 'number') return value;
	        const numeric = parseFloat(String(value).replace(/[^0-9.-]/g, ''));
	        return isNaN(numeric) ? undefined : numeric;
	    };

	    const total = normalizeNumber(result.total);
	    if (total !== undefined) {
	        result.total = total;
	    }

	    const taxAmount = normalizeNumber(result.taxAmount);
	    if (taxAmount !== undefined) {
	        result.taxAmount = taxAmount;
	    }

	    const quantity = normalizeNumber(result.quantity);
	    if (quantity !== undefined) {
	        result.quantity = quantity;
	    }

	    const unitAmount = normalizeNumber(result.unitAmount);
	    if (unitAmount !== undefined) {
	        result.unitAmount = unitAmount;
	    }

	    if (result.currencyCode) {
	        result.currencyCode = String(result.currencyCode).toUpperCase();
	    }

	    return result as ExtractionResult;
}

/**
 * Extract bill data using OpenRouter SDK with streaming
 */
async function extractWithOpenRouter(
    content: string,
    apiKey: string,
    model?: string
): Promise<ExtractionResult> {
	    const selectedModel = model || 'z-ai/glm-4.5-air:free';
    const openrouter = createOpenRouterClient(apiKey);

    console.log('[GmailToXero] [LLM] extractWithOpenRouter called', {
        model: selectedModel,
        contentLength: content.length
    });

    try {
        // 使用流式请求
        const stream = await openrouter.chat.send({
            model: selectedModel,
            messages: [
                { role: 'system', content: EXTRACTION_PROMPT },
                {
                    role: 'user',
                    content: `Please extract billing information from the following email and return ONLY a valid JSON object, no other text:\n\n${content}`
                }
            ],
            stream: true,
            streamOptions: {
                includeUsage: true
            }
        });

        let responseContent = '';
        for await (const chunk of stream) {
            const chunkContent = chunk.choices[0]?.delta?.content;
            if (chunkContent) {
                responseContent += chunkContent;
            }

            if (chunk.usage) {
                console.log('[GmailToXero] [LLM] OpenRouter usage for extraction', chunk.usage);
            }
        }

	        console.log('[GmailToXero] [LLM] OpenRouter response received, length:', responseContent.length);
	        return normalizeExtractionResult(parseJsonResponse(responseContent));
    } catch (error) {
        console.error('[GmailToXero] [LLM] OpenRouter extraction failed', error);
        throw error;
    }
}
