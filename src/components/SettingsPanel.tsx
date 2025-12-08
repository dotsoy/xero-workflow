import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { llmSettings, validateOpenRouterApiKey, type LLMSettings, type ApiKeyValidationResult } from '@/lib/llm';

// Popular OpenRouter models - free models first
const OPENROUTER_MODELS = [
	    { value: 'z-ai/glm-4.5-air:free', label: '🆓 GLM 4.5 Air (免费)' },
    { value: 'anthropic/claude-3.5-sonnet', label: 'Claude 3.5 Sonnet' },
    { value: 'anthropic/claude-3-opus', label: 'Claude 3 Opus' },
    { value: 'anthropic/claude-3-haiku', label: 'Claude 3 Haiku' },
    { value: 'openai/gpt-4o', label: 'GPT-4o' },
    { value: 'openai/gpt-4o-mini', label: 'GPT-4o Mini' },
    { value: 'google/gemini-pro-1.5', label: 'Gemini Pro 1.5' },
    { value: 'meta-llama/llama-3.1-70b-instruct', label: 'Llama 3.1 70B' },
    { value: 'qwen/qwen-2.5-72b-instruct', label: 'Qwen 2.5 72B' },
];

export function SettingsPanel() {
	    const [isOpen, setIsOpen] = useState(false);
	    const [provider, setProvider] = useState<'openai' | 'gemini' | 'openrouter'>('openrouter');
	    const [apiKey, setApiKey] = useState('');
	    const [model, setModel] = useState('z-ai/glm-4.5-air:free');
	    const [existingSettings, setExistingSettings] = useState<LLMSettings | null>(null);
	    const [validationStatus, setValidationStatus] = useState<'idle' | 'validating' | 'success' | 'error'>('idle');
	    const [validationError, setValidationError] = useState<string>('');
	    const [validationResult, setValidationResult] = useState<ApiKeyValidationResult | null>(null);
	    const queryClient = useQueryClient();

	    // Load existing LLM settings when the panel is opened so the user doesn't
	    // have to re-enter the API key every time. For security we don't
	    // repopulate the key into the input, but we reuse it on save if the
	    // provider stays the same.
	    useEffect(() => {
	        if (!isOpen) return;

	        let cancelled = false;
	        (async () => {
	            try {
	                const stored = await llmSettings.get();
	                if (!stored || cancelled) return;
	                setExistingSettings(stored);
	                setProvider(stored.provider);
	                if (stored.model) {
	                    setModel(stored.model);
	                }
	            } catch (error) {
	                console.warn('[GmailToXero] [Settings] Failed to load stored LLM settings', error);
	            }
	        })();

	        return () => {
	            cancelled = true;
	        };
	    }, [isOpen]);

    const saveMutation = useMutation({
        mutationFn: async (settings: LLMSettings) => {
			console.log('[GmailToXero] [Settings] Saving LLM settings to chrome.storage', {
				provider: settings.provider,
				hasApiKey: !!settings.apiKey,
				model: settings.model
			});
			await llmSettings.set(settings);
        },
        onSuccess: () => {
			console.log('[GmailToXero] [Settings] Settings saved successfully, resetting local state');
            queryClient.invalidateQueries({ queryKey: ['llm-settings'] });
            setIsOpen(false);
            setApiKey('');
            setValidationStatus('idle');
            setValidationError('');
        }
    });

	    const handleSave = async () => {
	        const trimmed = apiKey.trim();
	        const existingKey =
	            existingSettings && existingSettings.provider === provider
	                ? existingSettings.apiKey
	                : '';
	        const effectiveApiKey = trimmed || existingKey;

	        console.log('[GmailToXero] [Settings] handleSave called', {
	            provider,
	            model,
	            hasTypedApiKey: !!trimmed,
	            hasExistingApiKey: !!existingKey
	        });

	        if (!effectiveApiKey) {
	            return;
	        }

	        // Validate OpenRouter API key before saving when user typed a new key.
	        if (provider === 'openrouter' && trimmed) {
				console.log('[GmailToXero] [Settings] Provider is OpenRouter, starting API key validation');
            setValidationStatus('validating');
            setValidationError('');
            setValidationResult(null);

				const result = await validateOpenRouterApiKey(trimmed, model);
				console.log('[GmailToXero] [Settings] OpenRouter API key validation result', result);

            if (!result.valid) {
				console.warn('[GmailToXero] [Settings] OpenRouter API key validation failed');
                setValidationStatus('error');
                setValidationError(result.error || '验证失败');
                setValidationResult(result);
                return;
            }

            setValidationStatus('success');
            setValidationResult(result);

		            // 延迟保存，让用户看到验证结果
		            setTimeout(() => {
					console.log('[GmailToXero] [Settings] Validation succeeded, saving OpenRouter settings after delay');
		                const settings: LLMSettings = { provider, apiKey: trimmed, model };
		                saveMutation.mutate(settings);
		            }, 1500);
            return;
        }

	        const settings: LLMSettings =
	            provider === 'openrouter'
	                ? { provider, apiKey: effectiveApiKey, model }
	                : { provider, apiKey: effectiveApiKey };
        saveMutation.mutate(settings);
    };

    const resetValidation = () => {
        setValidationStatus('idle');
        setValidationError('');
        setValidationResult(null);
    };

	    const hasAnyApiKey =
	        !!apiKey.trim() ||
	        !!(
	            existingSettings &&
	            existingSettings.provider === provider &&
	            existingSettings.apiKey
	        );

    if (!isOpen) {
        return (
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(true)}
                className="absolute top-2 right-2"
            >
                <Settings className="h-4 w-4" />
            </Button>
        );
    }

    return (
        <div className="p-4 border-b bg-gray-50">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">LLM Settings</h3>
                <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                    ✕
                </Button>
            </div>

            <div className="space-y-3">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Provider
                    </label>
                    <select
                        value={provider}
                        onChange={(e) => setProvider(e.target.value as 'openai' | 'gemini' | 'openrouter')}
                        className="w-full rounded-md border border-gray-300 px-3 py-2"
                    >
                        <option value="openrouter">OpenRouter</option>
                        <option value="gemini">Gemini</option>
                        <option value="openai">OpenAI</option>
                    </select>
                </div>

                {provider === 'openrouter' && (
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Model
                        </label>
                        <select
                            value={model}
                            onChange={(e) => setModel(e.target.value)}
                            className="w-full rounded-md border border-gray-300 px-3 py-2"
                        >
                            {OPENROUTER_MODELS.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                <Input
                    label="API Key"
                    type="password"
                    value={apiKey}
                    onChange={(e) => {
                        setApiKey(e.target.value);
                        resetValidation();
                    }}
                    placeholder={`Enter your ${
                        provider === 'openrouter'
                            ? 'OpenRouter'
                            : provider === 'gemini'
                            ? 'Gemini'
                            : 'OpenAI'
                    } API key`}
                />

                {provider === 'openrouter' && (
                    <p className="text-xs text-gray-500">
                        Get your API key from{' '}
                        <a
                            href="https://openrouter.ai/keys"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                        >
                            openrouter.ai/keys
                        </a>
                    </p>
                )}

	                {/* Validation status display */}
                {validationStatus === 'error' && (
                    <div className="bg-red-50 border border-red-200 rounded-md p-3 space-y-2">
                        <div className="flex items-center gap-2 text-red-600 text-sm font-medium">
                            <XCircle className="h-4 w-4" />
                            <span>验证失败</span>
                        </div>
                        <p className="text-red-600 text-sm">{validationError}</p>
                    </div>
                )}
	                {validationStatus === 'success' && validationResult && (
                    <div className="bg-green-50 border border-green-200 rounded-md p-3 space-y-2">
                        <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
                            <CheckCircle className="h-4 w-4" />
                            <span>API Key 验证成功！</span>
                        </div>
                        {validationResult.model && (
                            <p className="text-xs text-green-700">
                                模型: {validationResult.model}
                            </p>
                        )}
                        {validationResult.response && (
                            <div className="text-xs text-green-700">
                                <span className="font-medium">模型回复: </span>
                                <span className="italic">"{validationResult.response}"</span>
                            </div>
                        )}
                        {validationResult.usage && (
                            <p className="text-xs text-green-600">
                                Token 使用: {validationResult.usage.totalTokens}
                                (输入: {validationResult.usage.promptTokens}, 输出: {validationResult.usage.completionTokens})
                            </p>
	                        )}
	                    </div>
	                )}

	                <Button
	                    onClick={handleSave}
	                    disabled={!hasAnyApiKey || saveMutation.isPending || validationStatus === 'validating'}
	                    className="w-full"
	                >
	                    {validationStatus === 'validating' ? (
	                        <span className="flex items-center gap-2">
	                            <Loader2 className="h-4 w-4 animate-spin" />
	                            验证中...
	                        </span>
	                    ) : saveMutation.isPending ? (
	                        '保存中...'
	                    ) : (
	                        '保存设置'
	                    )}
	                </Button>
            </div>
        </div>
    );
}
