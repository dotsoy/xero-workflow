import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button, Stack, Paper, Text, Box } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { AppLayout } from './AppLayout';
import { EmailList } from './EmailList';
import { BillDetails } from './BillDetails';
import { SettingsPanel } from './SettingsPanel';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';
import type { ExtractionResult } from '@/lib/types';
import { gmailService } from '@/services/gmail';
import { authService } from '@/services/auth';
import { parseGmailMessage, type GmailAPIContent } from '@/lib/gmail-api-parser';
import { Mail } from 'lucide-react';

const LABEL_FILTER_OPTIONS = [
    { value: 'ALL', label: 'All' },
    { value: 'INBOX', label: 'Inbox' },
    { value: 'UNREAD', label: 'Unread' },
    { value: 'STARRED', label: 'Starred' }
] as const;

type LabelFilterId = (typeof LABEL_FILTER_OPTIONS)[number]['value'];

// Simple wrapper for backward compatibility
export function ToastProvider({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

export function useToast() {
    return {
        showToast: (type: 'success' | 'error' | 'info' | 'warning', message: string) => {
            notifications.show({
                title: type.charAt(0).toUpperCase() + type.slice(1),
                message,
                color: type === 'success' ? 'teal' : type === 'error' ? 'red' : type === 'warning' ? 'yellow' : 'blue',
            });
        }
    };
}

export function ExtractionView() {
    const [view, setView] = useState<'list' | 'detail'>('list');
    const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
    const [extractedBill, setExtractedBill] = useState<ExtractionResult | null>(null);
    const [gmailContent, setGmailContent] = useState<GmailAPIContent | null>(null);
    const [labelFilter, setLabelFilter] = useState<LabelFilterId>('INBOX');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const { showToast } = useToast();

    // Query to list emails
    const {
        data: messages,
        isLoading: isLoadingMessages,
        error: listError,
        refetch: refetchMessages
    } = useQuery({
        queryKey: ['gmail-messages', labelFilter],
        queryFn: async () => {
            try {
                const labels = labelFilter === 'ALL' ? undefined : [labelFilter];
                return await gmailService.listMessages(10, labels);
            } catch (error: any) {
                if (error.message?.includes('token') || error.message?.includes('Auth') || error.message?.includes('401')) {
                    throw new Error('AUTH_REQUIRED');
                }
                throw error;
            }
        },
        retry: false
    });

    const isConnected = !listError || listError.message !== 'AUTH_REQUIRED';

    // OAuth Callback Handler
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        if (code) {
            window.history.replaceState({}, document.title, window.location.pathname);
            authService.handleCallback(code)
                .then(() => {
                    showToast('success', 'Successfully connected to Gmail');
                    refetchMessages();
                })
                .catch(err => {
                    showToast('error', 'Authentication failed: ' + err.message);
                });
        }
    }, [refetchMessages, showToast]);

    // Extraction Mutation
    const extractMutation = useMutation({
        mutationFn: async (messageId: string) => {
            const fullMessage = await gmailService.getMessageFull(messageId);
            const parsedContent = parseGmailMessage(fullMessage);
            setGmailContent(parsedContent);

            const extracted = await extractBillData(parsedContent.emailBody);
            const validation = validateExtraction(extracted);

            if (!validation.valid) throw new Error(`Extraction failed: ${validation.errors.map(e => e.message).join(', ')}`);
            if (validation.warnings.length > 0) validation.warnings.forEach(w => showToast('warning', w.message));

            setExtractedBill(extracted);
            return extracted;
        },
        onError: (error: Error) => showToast('error', error.message)
    });

    const handleConnect = async () => {
        try {
            await gmailService.getAuthToken(true);
        } catch (error: any) {
            showToast('error', 'Failed to connect: ' + error.message);
        }
    };

    const handleSelectMessage = (messageId: string) => {
        setSelectedMessageId(messageId);
        setView('detail');
        extractMutation.mutate(messageId);
    };

    const handleBack = () => {
        setView('list');
        setSelectedMessageId(null);
        setExtractedBill(null);
        setGmailContent(null);
    };

    const handleDownloadPdf = async (attachmentId: string, filename: string) => {
        if (!selectedMessageId) return;
        try {
            const blob = await gmailService.getAttachment(selectedMessageId, attachmentId);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error: any) {
            showToast('error', 'Failed download: ' + error.message);
        }
    };

    return (
        <AppLayout
            isConnected={isConnected}
            onConnect={handleConnect}
            onToggleSettings={() => setIsSettingsOpen(true)}
            isSettingsOpen={isSettingsOpen}
        >
            <SettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

            {!isConnected ? (
                <Stack align="center" justify="center" h="100%">
                    <Paper shadow="md" p="xl" radius="lg" withBorder style={{ maxWidth: 500 }}>
                        <Stack align="center" gap="lg">
                            <Box
                                style={{
                                    width: 80,
                                    height: 80,
                                    borderRadius: '16px',
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Mail size={40} color="white" />
                            </Box>
                            <div>
                                <Text size="xl" fw={800} ta="center" mb="xs">Connect to Gmail</Text>
                                <Text c="dimmed" ta="center">
                                    Connect your Gmail account to start scanning for bills and invoices automatically.
                                </Text>
                            </div>
                            <Button
                                onClick={handleConnect}
                                size="lg"
                                variant="gradient"
                                gradient={{ from: 'violet', to: 'grape', deg: 90 }}
                            >
                                Connect Gmail Account
                            </Button>
                        </Stack>
                    </Paper>
                </Stack>
            ) : view === 'list' ? (
                <EmailList
                    messages={messages}
                    isLoading={isLoadingMessages}
                    onSelectMessage={handleSelectMessage}
                    onRefresh={() => refetchMessages()}
                    labelFilter={labelFilter}
                    onLabelFilterChange={(val) => setLabelFilter(val as LabelFilterId)}
                    labelOptions={LABEL_FILTER_OPTIONS}
                />
            ) : (
                <BillDetails
                    isLoading={extractMutation.isPending}
                    error={extractMutation.error}
                    bill={extractedBill}
                    gmailContent={gmailContent}
                    onUpdateBill={setExtractedBill}
                    onBack={handleBack}
                    onRetry={() => selectedMessageId && extractMutation.mutate(selectedMessageId)}
                    onDownloadPdf={handleDownloadPdf}
                />
            )}
        </AppLayout>
    );
}
