import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, CheckCircle, XCircle, Loader2, X, Key, Sparkles } from 'lucide-react';
import {
    Button as AriaButton,
    Select as AriaSelect,
    SelectItem,
    SelectPopover,
    SelectProvider,
    useSelectStore,
} from '@ariakit/react';
import { cn } from '@/lib/utils';
import { llmSettings, validateOpenRouterApiKey, type LLMSettings, type ApiKeyValidationResult } from '@/lib/llm';

// Inline UI components
function Button({
    children,
    className,
    variant = 'default',
    size = 'md',
    ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    size?: 'sm' | 'md' | 'lg' | 'icon';
}) {
    return (
        <AriaButton
            className={cn(
                'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium',
                'transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500',
                'disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
                variant === 'default' && 'bg-blue-600 text-white hover:bg-blue-700',
                variant === 'secondary' && 'bg-slate-100 text-slate-900 hover:bg-slate-200',
                variant === 'outline' && 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                variant === 'ghost' && 'text-slate-600 hover:bg-slate-100',
                variant === 'destructive' && 'bg-red-600 text-white hover:bg-red-700',
                size === 'sm' && 'h-8 px-3 text-xs',
                size === 'md' && 'h-9 px-4 text-sm',
                size === 'lg' && 'h-11 px-6 text-base',
                size === 'icon' && 'h-9 w-9 p-0',
                className
            )}
            {...props}
        >
            {children}
        </AriaButton>
    );
}

function Card({ children, className, variant }: { children: React.ReactNode; className?: string; variant?: string }) {
    return (
        <div className={cn('rounded-xl border border-slate-200 bg-white shadow-sm', className)}>
            {children}
        </div>
    );
}

function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('p-4 border-b border-slate-100', className)}>{children}</div>;
}

function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return <h3 className={cn('text-base font-semibold text-slate-900', className)}>{children}</h3>;
}

function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
    return <div className={cn('p-4', className)}>{children}</div>;
}

function Badge({
    children,
    className,
    variant = 'default'
}: {
    children: React.ReactNode;
    className?: string;
    variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'outline';
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                variant === 'default' && 'bg-blue-100 text-blue-800',
                variant === 'secondary' && 'bg-slate-100 text-slate-800',
                variant === 'success' && 'bg-emerald-100 text-emerald-800',
                variant === 'warning' && 'bg-amber-100 text-amber-800',
                variant === 'error' && 'bg-red-100 text-red-800',
                variant === 'outline' && 'border border-slate-200 bg-white text-slate-600',
                className
            )}
        >
            {children}
        </span>
    );
}

function Select({
    label,
    value,
    onChange,
    options,
}: {
    label?: string;
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
}) {
    const store = useSelectStore({ value, setValue: onChange });
    const selectedOption = options.find(opt => opt.value === value);

    return (
        <SelectProvider store={store}>
            <div className="w-full space-y-1.5">
                {label && <label className="block text-sm font-medium text-slate-700">{label}</label>}
                <AriaSelect
                    className={cn(
                        'flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-sm',
                        'cursor-pointer hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500'
                    )}
                >
                    {selectedOption?.label ?? 'Select'}
                </AriaSelect>
                <SelectPopover gutter={4} sameWidth className="z-50 rounded-lg border border-slate-200 bg-white shadow-lg max-h-60 overflow-y-auto">
                    {options.map(opt => (
                        <SelectItem
                            key={opt.value}
                            value={opt.value}
                            className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 data-[active-item]:bg-slate-100"
                        >
                            {opt.label}
                        </SelectItem>
                    ))}
                </SelectPopover>
            </div>
        </SelectProvider>
    );
}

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

/**
 * Mask an API key for display, showing only prefix and last 4 chars.
 * e.g. "sk-or-v1-abc123...xyz9"
 */
function maskApiKey(key: string): string {
    if (key.length <= 12) return '****';
    const prefix = key.slice(0, 8);
    const suffix = key.slice(-4);
    return `${prefix}...${suffix}`;
}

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
                size="icon"
                onClick={() => setIsOpen(true)}
                className="absolute top-2 right-2"
            >
                <Settings className="h-4 w-4" />
            </Button>
        );
    }

    return (
        <Card variant="default" className="m-3 animate-scale-in">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600">
                            <Sparkles className="h-4 w-4 text-white" />
                        </div>
                        <CardTitle>LLM Settings</CardTitle>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                <Select
                    label="Provider"
                    value={provider}
                    onChange={(value) => setProvider(value as 'openai' | 'gemini' | 'openrouter')}
                    options={[
                        { value: 'openrouter', label: 'OpenRouter' },
                        { value: 'gemini', label: 'Gemini' },
                        { value: 'openai', label: 'OpenAI' }
                    ]}
                />

                {provider === 'openrouter' && (
                    <Select
                        label="Model"
                        value={model}
                        onChange={(value) => setModel(value)}
                        options={OPENROUTER_MODELS}
                    />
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
                                    <span className="text-sm font-medium text-emerald-700">API Key 已配置</span>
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
                                : `Enter your ${
                                      provider === 'openrouter'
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
                            <span>验证失败</span>
                        </div>
                        <p className="text-red-600 text-xs">{validationError}</p>
                    </div>
                )}
                {validationStatus === 'success' && validationResult && (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                        <div className="flex items-center gap-2 text-emerald-700 text-sm font-medium">
                            <CheckCircle className="h-4 w-4" />
                            <span>API Key 验证成功！</span>
                        </div>
                        {validationResult.model && (
                            <p className="text-xs text-emerald-700">
                                模型: {validationResult.model}
                            </p>
                        )}
                        {validationResult.response && (
                            <div className="text-xs text-emerald-700">
                                <span className="font-medium">模型回复: </span>
                                <span className="italic">"{validationResult.response}"</span>
                            </div>
                        )}
                        {validationResult.usage && (
                            <p className="text-xs text-emerald-600">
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
                        <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            验证中...
                        </>
                    ) : saveMutation.isPending ? (
                        '保存中...'
                    ) : (
                        '保存设置'
                    )}
                </Button>
            </CardContent>
        </Card>
    );
}
