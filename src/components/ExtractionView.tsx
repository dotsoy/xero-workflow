import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AppLayout } from './AppLayout';
import { EmailList } from './EmailList';
import { BillDetails } from './BillDetails';
import { SettingsPanel } from './SettingsPanel';
import { Button } from './ui/common';
import { extractBillData } from '@/lib/llm';
import { validateExtraction } from '@/lib/validation';
import type { ExtractionResult } from '@/lib/types';
import { gmailService } from '@/services/gmail';
import { authService } from '@/services/auth';
import { parseGmailMessage, type GmailAPIContent } from '@/lib/gmail-api-parser';
import { Mail } from 'lucide-react';
// Removed self-import
// Wait, ToastContext was defined in ExtractionView. I should move it to a provider file or main.tsx.
// For now, I will keep ToastProvider in this file but export it, or better, move it to `providers.tsx`.
// The file `src/providers.tsx` exists. I should check it.

// Let's assume for this rewrite that I need to keep ToastContext definition here OR move it.
// Checking `src/providers.tsx` would be good practice, but to save steps I will re-define it here or use a better approach.
// Existing `App.tsx` imports `ToastProvider` from `ExtractionView`. 
// So I MUST export `ToastProvider` from `ExtractionView.tsx` (or re-export it if I move it).
// I'll keep `ToastProvider` in this file for compatibility for now.

const LABEL_FILTER_OPTIONS = [
    { value: 'ALL', label: 'All' },
    { value: 'INBOX', label: 'Inbox' },
    { value: 'UNREAD', label: 'Unread' },
    { value: 'STARRED', label: 'Starred' }
] as const;

type LabelFilterId = (typeof LABEL_FILTER_OPTIONS)[number]['value'];

// ============================================================================
// Toast Logic (Kept for now)
// ============================================================================
import { createContext, useContext, useCallback } from 'react'; // Re-import
import { CheckCircle, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastType = 'success' | 'error' | 'info' | 'warning';
interface ToastContextType {
    showToast: (type: ToastType, message: string, duration?: number) => void;
}
const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) return { showToast: () => { } };
    return context;
}

interface ToastItem {
    id: string;
    type: ToastType;
    message: string;
    duration: number;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const showToast = useCallback((type: ToastType, message: string, duration = 4000) => {
        const id = `${Date.now()}-${Math.random()}`;
        setToasts(prev => [...prev, { id, type, message, duration }]);
        if (duration > 0) setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration);
    }, []);

    const icons = { success: CheckCircle, error: AlertCircle, info: Info, warning: AlertTriangle };
    const styles = {
        success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        error: 'bg-red-50 border-red-200 text-red-900',
        info: 'bg-blue-50 border-blue-200 text-blue-900',
        warning: 'bg-amber-50 border-amber-200 text-amber-900'
    };

    return (
        <ToastContext.Provider value={{ showToast }}>
            {children}
            <div className="fixed bottom-4 right-4 z-50 flex flex-col-reverse gap-3 max-w-sm pointer-events-none">
                {toasts.map(toast => {
                    const Icon = icons[toast.type];
                    return (
                        <div key={toast.id} className={cn('pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg', styles[toast.type])}>
                            <Icon className="h-5 w-5 flex-shrink-0 mt-0.5" />
                            <p className="flex-1 text-sm font-medium">{toast.message}</p>
                            <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} className="flex-shrink-0 rounded-md p-1 hover:bg-black/5">
                                <X className="h-4 w-4 opacity-60" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

// ============================================================================
// Main Component
// ============================================================================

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
            // refetchMessages(); // Usually redirects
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

    // If Auth Required and we are in "list" view (initial load), show Connect UI inside main area?
    // The AppLayout has a sidebar with "Connect Gmail".
    // If global error is AUTH_REQUIRED, we can show a nice empty state in the main area too.

    return (
        <AppLayout
            isConnected={isConnected}
            onConnect={handleConnect}
            onToggleSettings={() => setIsSettingsOpen(true)}
            isSettingsOpen={isSettingsOpen}
        >
            <SettingsPanel isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

            {!isConnected ? (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center bg-slate-50/50">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm border border-slate-100 mb-6 group transition-transform hover:scale-105">
                        <Mail className="h-8 w-8 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight mb-2">Connect to Gmail</h2>
                    <p className="text-slate-500 max-w-sm mb-8 leading-relaxed">
                        Connect your Gmail account to start scanning for bills and invoices automatically.
                    </p>
                    <Button onClick={handleConnect} size="lg" className="shadow-lg shadow-indigo-200">
                        Connect Gmail Account
                    </Button>
                </div>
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
