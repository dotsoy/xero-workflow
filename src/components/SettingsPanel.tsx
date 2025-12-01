import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { llmSettings, type LLMSettings } from '@/lib/llm';

export function SettingsPanel() {
    const [isOpen, setIsOpen] = useState(false);
    const [provider, setProvider] = useState<'openai' | 'gemini'>('gemini');
    const [apiKey, setApiKey] = useState('');
    const queryClient = useQueryClient();

    const saveMutation = useMutation({
        mutationFn: async (settings: LLMSettings) => {
            await llmSettings.set(settings);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['llm-settings'] });
            setIsOpen(false);
            setApiKey('');
        }
    });

    const handleSave = () => {
        if (!apiKey.trim()) return;
        saveMutation.mutate({ provider, apiKey });
    };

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
                        onChange={(e) => setProvider(e.target.value as 'openai' | 'gemini')}
                        className="w-full rounded-md border border-gray-300 px-3 py-2"
                    >
                        <option value="gemini">Gemini</option>
                        <option value="openai">OpenAI</option>
                    </select>
                </div>

                <Input
                    label="API Key"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={`Enter your ${provider === 'gemini' ? 'Gemini' : 'OpenAI'} API key`}
                />

                <Button
                    onClick={handleSave}
                    disabled={!apiKey.trim() || saveMutation.isPending}
                    className="w-full"
                >
                    {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
                </Button>
            </div>
        </div>
    );
}
