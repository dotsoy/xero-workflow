import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Search, Star } from 'lucide-react';
import { Button as AriaButton } from '@ariakit/react';
import { accountCodes } from '@/lib/account-codes';
import { cn } from '@/lib/utils';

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

function Input({
    className,
    ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            className={cn(
                'flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm',
                'placeholder:text-slate-400 hover:border-slate-300',
                'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1',
                'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
                className
            )}
            {...props}
        />
    );
}

interface AccountCodeSelectorProps {
    value: string;
    onChange: (code: string) => void;
    vendorName?: string;
    className?: string;
}

export function AccountCodeSelector({
    value,
    onChange,
    vendorName,
    className
}: AccountCodeSelectorProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);

    const { data: allCodes = [] } = useQuery({
        queryKey: ['account-codes'],
        queryFn: () => accountCodes.getAll()
    });

    const { data: recentCodes = [] } = useQuery({
        queryKey: ['recent-codes'],
        queryFn: () => accountCodes.getRecentCodes()
    });

    const { data: suggestion } = useQuery({
        queryKey: ['account-code-suggestion', vendorName],
        queryFn: () => vendorName ? accountCodes.suggestForVendor(vendorName) : null,
        enabled: !!vendorName
    });

    const filteredCodes = searchQuery
        ? allCodes.filter(code =>
            code.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
            code.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            code.category.toLowerCase().includes(searchQuery.toLowerCase())
        )
        : allCodes;

    const recentCodeObjects = allCodes.filter(code => recentCodes.includes(code.code));

    const handleSelect = (code: string) => {
        onChange(code);
        accountCodes.addRecentCode(code);
        setIsOpen(false);
    };

    const selectedCode = allCodes.find(c => c.code === value);

    return (
        <div className={cn('relative', className)}>
            <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                    Account Code
                    {suggestion && !value && (
                        <span className="ml-2 text-xs text-blue-600">
                            (Suggested: {suggestion.code} - {suggestion.name})
                        </span>
                    )}
                </label>

                <div className="relative">
                    <input
                        type="text"
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        onFocus={() => setIsOpen(true)}
                        placeholder="e.g., 400"
                        className="w-full rounded-md border border-gray-300 px-3 py-2 pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                        type="button"
                        onClick={() => setIsOpen(!isOpen)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                        <Search className="h-4 w-4" />
                    </button>
                </div>

                {selectedCode && (
                    <p className="text-xs text-gray-600">
                        {selectedCode.name} - {selectedCode.category}
                    </p>
                )}

                {suggestion && !value && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleSelect(suggestion.code)}
                        className="w-full"
                    >
                        Use suggested: {suggestion.code} - {suggestion.name}
                    </Button>
                )}
            </div>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className="absolute z-20 mt-1 w-full rounded-md border border-gray-200 bg-white shadow-lg max-h-80 overflow-auto">
                        <div className="p-2 border-b sticky top-0 bg-white">
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search codes..."
                                className="text-sm"
                            />
                        </div>

                        {recentCodeObjects.length > 0 && !searchQuery && (
                            <div className="border-b">
                                <div className="px-3 py-2 text-xs font-semibold text-gray-500 flex items-center gap-1">
                                    <Star className="h-3 w-3" />
                                    Recently Used
                                </div>
                                {recentCodeObjects.map((code) => (
                                    <button
                                        key={code.code}
                                        type="button"
                                        onClick={() => handleSelect(code.code)}
                                        className="w-full px-3 py-2 text-left hover:bg-blue-50 flex justify-between items-start"
                                    >
                                        <div>
                                            <div className="font-medium text-sm">{code.code}</div>
                                            <div className="text-xs text-gray-600">{code.name}</div>
                                        </div>
                                        <div className="text-xs text-gray-500">{code.category}</div>
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="max-h-60 overflow-auto">
                            {filteredCodes.length === 0 ? (
                                <div className="px-3 py-4 text-sm text-gray-500 text-center">
                                    No codes found
                                </div>
                            ) : (
                                filteredCodes.map((code) => (
                                    <button
                                        key={code.code}
                                        type="button"
                                        onClick={() => handleSelect(code.code)}
                                        className={cn(
                                            'w-full px-3 py-2 text-left hover:bg-blue-50 flex justify-between items-start',
                                            code.code === value && 'bg-blue-100'
                                        )}
                                    >
                                        <div className="flex-1">
                                            <div className="font-medium text-sm">{code.code}</div>
                                            <div className="text-xs text-gray-600">{code.name}</div>
                                            {code.description && (
                                                <div className="text-xs text-gray-500 mt-0.5">
                                                    {code.description}
                                                </div>
                                            )}
                                        </div>
                                        <div className="text-xs text-gray-500 ml-2">{code.category}</div>
                                    </button>
                                ))
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
