import type { ExtractionResult } from './types';
import { OpenRouter } from '@openrouter/sdk';

const SETTINGS_KEY = 'llm_settings';

export interface LLMSettings {
    apiKey: string;
    provider: 'openai' | 'gemini' | 'openrouter';
    model?: string; // Optional: for OpenRouter model selection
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
    model: string = 'x-ai/grok-4.1-fast:free'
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
1. Return ONLY a valid JSON object with the extracted fields, no extra text.
2. Include a "confidence" object with scores (0-100) for each extracted field.
3. For OPTIONAL fields, if a field cannot be found, omit it from the response.
4. For REQUIRED fields (contactName, date, invoiceNumber, total, currencyCode, description), you MUST always provide a value. If you are unsure, make your best guess from context and set a low confidence (e.g. 20-40).
5. Use today's date if invoice date is unclear (but set low confidence).
6. For contactName, extract the company/vendor name, not individual person names.
7. Ensure all amounts are numbers without currency symbols (e.g. 1234.56, not "1,234.56 USD").
8. Description should be concise (max 100 characters).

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
    const selectedModel = model || 'x-ai/grok-4.1-fast:free';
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
