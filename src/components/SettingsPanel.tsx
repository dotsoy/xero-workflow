import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Drawer, TextInput, Select, Button, Stack, Group, Text, Alert, Badge, Box, PasswordInput, Anchor, Loader } from '@mantine/core';
import { CheckCircle, XCircle, Key, Sparkles, AlertCircle } from 'lucide-react';
import { llmSettings, validateOpenRouterApiKey, type LLMSettings, type ApiKeyValidationResult } from '@/lib/llm';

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

    return (
        <Drawer
            opened={isOpen}
            onClose={onClose}
            title={
                <Group gap="sm">
                    <Box
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: '8px',
                            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Sparkles size={18} color="white" />
                    </Box>
                    <Text size="lg" fw={700}>LLM Settings</Text>
                </Group>
            }
            position="right"
            size="md"
            padding="xl"
        >
            <Stack gap="lg">
                {/* Provider Selection */}
                <Select
                    label="Provider"
                    description="Choose your LLM provider"
                    value={provider}
                    onChange={(value) => setProvider(value as 'openai' | 'gemini' | 'openrouter')}
                    data={[
                        { value: 'openrouter', label: 'OpenRouter' },
                        { value: 'gemini', label: 'Gemini' },
                        { value: 'openai', label: 'OpenAI' }
                    ]}
                />

                {/* Model Selection (OpenRouter only) */}
                {provider === 'openrouter' && (
                    <Select
                        label="Model"
                        description="Select the AI model to use"
                        value={model}
                        onChange={(value) => setModel(value || 'z-ai/glm-4.5-air:free')}
                        data={OPENROUTER_MODELS}
                        searchable
                    />
                )}

                {/* Existing API Key Display */}
                {existingSettings &&
                    existingSettings.provider === provider &&
                    existingSettings.apiKey &&
                    !apiKey.trim() && (
                        <Alert
                            icon={<Key size={16} />}
                            title="API Key Configured"
                            color="teal"
                            variant="light"
                        >
                            <Group justify="space-between">
                                <Text size="sm" c="dimmed" ff="monospace">
                                    {maskApiKey(existingSettings.apiKey)}
                                </Text>
                                <Badge color="teal" variant="light">Active</Badge>
                            </Group>
                        </Alert>
                    )}

                {/* API Key Input */}
                <PasswordInput
                    label="API Key"
                    description={
                        existingSettings &&
                            existingSettings.provider === provider &&
                            existingSettings.apiKey
                            ? 'Enter new key to replace existing one'
                            : `Enter your ${provider === 'openrouter'
                                ? 'OpenRouter'
                                : provider === 'gemini'
                                    ? 'Gemini'
                                    : 'OpenAI'
                            } API key`
                    }
                    value={apiKey}
                    onChange={(e) => {
                        setApiKey(e.target.value);
                        resetValidation();
                    }}
                    placeholder={`sk-...`}
                />

                {/* OpenRouter Link */}
                {provider === 'openrouter' && (
                    <Text size="xs" c="dimmed">
                        Get your API key from{' '}
                        <Anchor href="https://openrouter.ai/keys" target="_blank" size="xs">
                            openrouter.ai/keys
                        </Anchor>
                    </Text>
                )}

                {/* Validation Status */}
                {validationStatus === 'error' && (
                    <Alert icon={<XCircle size={16} />} title="Validation Failed" color="red">
                        <Text size="sm">{validationError}</Text>
                    </Alert>
                )}

                {validationStatus === 'success' && validationResult && (
                    <Alert icon={<CheckCircle size={16} />} title="API Key Validated!" color="teal">
                        {validationResult.model && (
                            <Text size="sm">Model: {validationResult.model}</Text>
                        )}
                    </Alert>
                )}

                {/* Save Button */}
                <Button
                    onClick={handleSave}
                    disabled={!hasAnyApiKey || saveMutation.isPending || validationStatus === 'validating'}
                    fullWidth
                    size="lg"
                    variant="gradient"
                    gradient={{ from: 'violet', to: 'grape', deg: 90 }}
                    leftSection={
                        validationStatus === 'validating' ? (
                            <Loader size="xs" color="white" />
                        ) : null
                    }
                >
                    {validationStatus === 'validating'
                        ? 'Validating...'
                        : saveMutation.isPending
                            ? 'Saving...'
                            : 'Save Settings'}
                </Button>
            </Stack>
        </Drawer>
    );
}
