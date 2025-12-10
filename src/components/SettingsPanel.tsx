import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, CheckCircle, XCircle, Loader2, X, Key, Sparkles } from 'lucide-react';
import { llmSettings, validateOpenRouterApiKey, type LLMSettings, type ApiKeyValidationResult } from '@/lib/llm';
import { Button, Card, CardHeader, CardTitle, CardContent, Badge, LabelSelect } from './ui/common';

// Models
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

function maskApiKey(key: string): string {
    if (key.length <= 12) return '****';
    const prefix = key.slice(0, 8);
    const suffix = key.slice(-4);
    return `${prefix}...${suffix}`;
}

interface SettingsPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

export function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
    const [provider, setProvider] = useState<'openai' | 'gemini' | 'openrouter'>('openrouter');
    const [apiKey, setApiKey] = useState('');
    const [model, setModel] = useState('z-ai/glm-4.5-air:free');
    const [existingSettings, setExistingSettings] = useState<LLMSettings | null>(null);
    const [validationStatus, setValidationStatus] = useState<'idle' | 'validating' | 'success' | 'error'>('idle');
    const [validationError, setValidationError] = useState<string>('');
    const [validationResult, setValidationResult] = useState<ApiKeyValidationResult | null>(null);
    const queryClient = useQueryClient();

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
            await llmSettings.set(settings);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['llm-settings'] });
            onClose();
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

        if (!effectiveApiKey) {
            return;
        }

        // Validate OpenRouter API key before saving when user typed a new key.
        if (provider === 'openrouter' && trimmed) {
            setValidationStatus('validating');
            setValidationError('');
            setValidationResult(null);

            const result = await validateOpenRouterApiKey(trimmed, model);

            if (!result.valid) {
                setValidationStatus('error');
                setValidationError(result.error || '验证失败');
                setValidationResult(result);
                return;
            }

            setValidationStatus('success');
            setValidationResult(result);

            // 延迟保存，让用户看到验证结果
            setTimeout(() => {
                const settings: LLMSettings = { provider, apiKey: trimmed, model };
                saveMutation.mutate(settings);
            }, 1000);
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

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm animate-fade-in">
            <Card className="w-full max-w-md m-4 shadow-xl animate-scale-in">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
                                <Sparkles className="h-4 w-4 text-white" />
                            </div>
                            <CardTitle>LLM Settings</CardTitle>
                        </div>
                        <Button variant="ghost" size="icon" onClick={onClose}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-slate-700">Provider</label>
                        <LabelSelect
                            value={provider}
                            onChange={(value) => setProvider(value as 'openai' | 'gemini' | 'openrouter')}
                            options={[
                                { value: 'openrouter', label: 'OpenRouter' },
                                { value: 'gemini', label: 'Gemini' },
                                { value: 'openai', label: 'OpenAI' }
                            ]}
                        />
                    </div>

                    {provider === 'openrouter' && (
                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-slate-700">Model</label>
                            <LabelSelect
                                value={model}
                                onChange={(value) => setModel(value)}
                                options={OPENROUTER_MODELS}
                            />
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-slate-700">
                            API Key
                        </label>
                        {existingSettings &&
                            existingSettings.provider === provider &&
                            existingSettings.apiKey &&
                            !apiKey.trim() && (
                                <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                                        <Key className="h-3 w-3 text-emerald-600" />
                                    </div>
                                    <div className="flex-1">
                                        <span className="text-sm font-medium text-emerald-700">API Key Configured</span>
                                        <span className="ml-2 font-mono text-xs text-emerald-600">
                                            {maskApiKey(existingSettings.apiKey)}
                                        </span>
                                    </div>
                                    <Badge variant="success">Active</Badge>
                                </div>
                            )}
                        <input
                            type="password"
                            value={apiKey}
                            onChange={(e) => {
                                setApiKey(e.target.value);
                                resetValidation();
                            }}
                            placeholder={
                                existingSettings &&
                                    existingSettings.provider === provider &&
                                    existingSettings.apiKey
                                    ? 'Enter new key to replace...'
                                    : `Enter your ${provider === 'openrouter'
                                        ? 'OpenRouter'
                                        : provider === 'gemini'
                                            ? 'Gemini'
                                            : 'OpenAI'
                                    } API key`
                            }
                            className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm transition-colors hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 placeholder:text-slate-400"
                        />
                    </div>

                    {provider === 'openrouter' && (
                        <p className="text-xs text-slate-500">
                            Get your API key from{' '}
                            <a
                                href="https://openrouter.ai/keys"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:underline font-medium"
                            >
                                openrouter.ai/keys
                            </a>
                        </p>
                    )}

                    {/* Validation status display */}
                    {validationStatus === 'error' && (
                        <div className="rounded-lg bg-red-50 border border-red-200 p-3 space-y-2">
                            <div className="flex items-center gap-2 text-red-700 text-sm font-medium">
                                <XCircle className="h-4 w-4" />
                                <span>Validation Failed</span>
                            </div>
                            <p className="text-red-600 text-xs">{validationError}</p>
                        </div>
                    )}
                    {validationStatus === 'success' && validationResult && (
                        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                            <div className="flex items-center gap-2 text-emerald-700 text-sm font-medium">
                                <CheckCircle className="h-4 w-4" />
                                <span>API Key Validated!</span>
                            </div>
                            {validationResult.model && (
                                <p className="text-xs text-emerald-700">
                                    Model: {validationResult.model}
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
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Validating...
                            </>
                        ) : saveMutation.isPending ? (
                            'Saving...'
                        ) : (
                            'Save Settings'
                        )}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
