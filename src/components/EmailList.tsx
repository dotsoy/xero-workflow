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
        <div className="h-full flex flex-col bg-[#FAFBFC]">
            {/* Header / Filter Toolbar */}
            <div className="sticky top-0 z-10 border-b border-[#DFE1E6] bg-white px-6 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <h2 className="text-lg font-semibold text-[#253858]">Inbox</h2>
                    <Badge variant="default">
                        {messages?.length || 0}
                    </Badge>
                </div>
                <div className="flex items-center gap-2">
                    <LabelSelect
                        value={labelFilter}
                        onChange={onLabelFilterChange}
                        options={labelOptions}
                        className="h-9 w-32"
                    />
                    <Button
                        variant="subtle"
                        size="md"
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
                <div className="flex-1 overflow-y-auto p-6 space-y-2">
                    {messages?.map((msg) => (
                        <div
                            key={msg.id}
                            onClick={() => onSelectMessage(msg.id)}
                            className={cn(
                                "group relative flex flex-col gap-2 px-5 py-4 rounded-lg border border-[#DFE1E6] bg-white cursor-pointer",
                                "transition-all duration-150",
                                "hover:shadow-[0_4px_8px_-2px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]",
                                "active:shadow-[0_1px_1px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]"
                            )}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <div className="h-8 w-8 rounded-full bg-[#DEEBFF] flex items-center justify-center shrink-0">
                                        <span className="text-xs font-bold text-[#0747A6]">
                                            {msg.from.charAt(0).toUpperCase()}
                                        </span>
                                    </div>
                                    <span className="font-semibold text-sm text-[#253858] truncate">
                                        {msg.from}
                                    </span>
                                </div>
                                <span className="text-xs font-medium text-[#7A869A] whitespace-nowrap flex items-center gap-1.5">
                                    <Clock className="h-3.5 w-3.5" />
                                    {new Date(Number(msg.internalDate)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                </span>
                            </div>

                            <div className="pl-11">
                                <h3 className="text-sm font-semibold text-[#253858] line-clamp-1 mb-1">
                                    {msg.subject || '(No Subject)'}
                                </h3>
                                <p className="text-sm text-[#505F79] line-clamp-2 leading-relaxed">
                                    {msg.snippet}
                                </p>
                            </div>
                        </div>
                    ))}

                    {messages?.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-24 text-center">
                            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EBECF0] mb-4">
                                <Inbox className="h-8 w-8 text-[#7A869A]" />
                            </div>
                            <h3 className="text-base font-semibold text-[#253858] mb-1">No emails found</h3>
                            <p className="text-sm text-[#505F79]">Try changing the filter or refreshing.</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
