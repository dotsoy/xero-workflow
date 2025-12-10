import type { GmailMessageSummary } from '@/services/gmail';
import { Badge, LoadingSpinner, LabelSelect, Button } from './ui/common';
import { Inbox, RefreshCw, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EmailListProps {
    messages: GmailMessageSummary[] | undefined;
    isLoading: boolean;
    onSelectMessage: (id: string) => void;
    onRefresh: () => void;
    labelFilter: string;
    onLabelFilterChange: (value: string) => void;
    labelOptions: readonly { value: string; label: string }[];
}

export function EmailList({
    messages,
    isLoading,
    onSelectMessage,
    onRefresh,
    labelFilter,
    onLabelFilterChange,
    labelOptions
}: EmailListProps) {

    return (
        <div className="h-full flex flex-col bg-slate-50/50">
            {/* Header / Filter Toolbar */}
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                    <h2 className="text-base font-semibold text-slate-900 tracking-tight">Inbox</h2>
                    <Badge variant="secondary" className="px-2">
                        {messages?.length || 0}
                    </Badge>
                </div>
                <div className="flex items-center gap-2">
                    <LabelSelect
                        value={labelFilter}
                        onChange={onLabelFilterChange}
                        options={labelOptions}
                        className="h-8 w-28"
                    />
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onRefresh}
                        title="Refresh emails"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* List Content */}
            {isLoading ? (
                <div className="flex flex-1 items-center justify-center">
                    <LoadingSpinner label="Syncing with Gmail..." />
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages?.map((msg) => (
                        <div
                            key={msg.id}
                            onClick={() => onSelectMessage(msg.id)}
                            className={cn(
                                "group relative flex flex-col gap-1 p-4 rounded-xl border border-slate-200 bg-white shadow-sm cursor-pointer transition-all duration-200",
                                "hover:border-indigo-300 hover:shadow-md active:scale-[0.99]"
                            )}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0">
                                    <div className="h-8 w-8 rounded-full bg-indigo-50 flex items-center justify-center shrink-0">
                                        <span className="text-xs font-bold text-indigo-600">
                                            {msg.from.charAt(0).toUpperCase()}
                                        </span>
                                    </div>
                                    <span className="font-semibold text-sm text-slate-900 truncate">
                                        {msg.from}
                                    </span>
                                </div>
                                <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {new Date(Number(msg.internalDate)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                </span>
                            </div>

                            <div className="pl-10">
                                <h3 className="text-sm font-medium text-slate-800 line-clamp-1 mb-0.5">
                                    {msg.subject || '(No Subject)'}
                                </h3>
                                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                    {msg.snippet}
                                </p>
                            </div>
                        </div>
                    ))}

                    {messages?.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 mb-4">
                                <Inbox className="h-8 w-8 text-slate-400" />
                            </div>
                            <h3 className="text-sm font-medium text-slate-900">No emails found</h3>
                            <p className="text-xs text-slate-500 mt-1">Try changing the filter or refreshing.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
