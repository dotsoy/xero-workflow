import {
    Select as AriaSelect,
    SelectItem as AriaSelectItem,
    SelectLabel as AriaSelectLabel,
    SelectPopover,
    SelectProvider,
    useSelectStore,
} from '@ariakit/react';
import { cn } from '@/lib/utils';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
    value: string;
    label: string;
}

interface SelectProps {
    label?: string;
    error?: string;
    options: SelectOption[];
    value?: string;
    defaultValue?: string;
    onChange?: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
    className?: string;
}

export function Select({
    label,
    error,
    options,
    value,
    defaultValue,
    onChange,
    placeholder = 'Select an option',
    disabled,
    className,
}: SelectProps) {
    const store = useSelectStore({
        value,
        defaultValue: defaultValue ?? options[0]?.value,
        setValue: onChange,
    });

    const selectedValue = store.useState('value');
    const selectedOption = options.find(opt => opt.value === selectedValue);

    return (
        <SelectProvider store={store}>
            <div className="w-full space-y-1.5">
                {label && (
                    <AriaSelectLabel className="block text-sm font-medium text-slate-700">
                        {label}
                    </AriaSelectLabel>
                )}
                <AriaSelect
                    disabled={disabled}
                    className={cn(
                        'flex h-9 w-full items-center justify-between rounded-lg border bg-white px-3 py-2 text-sm',
                        'transition-colors duration-150 cursor-pointer',
                        'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1',
                        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
                        'data-[focus-visible]:ring-2 data-[focus-visible]:ring-blue-500',
                        error
                            ? 'border-red-300 focus:ring-red-500'
                            : 'border-slate-200 hover:border-slate-300',
                        className
                    )}
                >
                    <span className={cn(!selectedOption && 'text-slate-400')}>
                        {selectedOption?.label ?? placeholder}
                    </span>
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                </AriaSelect>
                <SelectPopover
                    gutter={4}
                    sameWidth
                    className={cn(
                        'z-50 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg',
                        'animate-fade-in origin-top',
                        'max-h-60 overflow-y-auto'
                    )}
                >
                    {options.map(opt => (
                        <AriaSelectItem
                            key={opt.value}
                            value={opt.value}
                            className={cn(
                                'flex items-center justify-between gap-2 px-3 py-2 text-sm cursor-pointer',
                                'transition-colors duration-75',
                                'data-[active-item]:bg-slate-100',
                                'data-[focus-visible]:bg-slate-100',
                                selectedValue === opt.value && 'text-blue-600 font-medium'
                            )}
                        >
                            {opt.label}
                            {selectedValue === opt.value && (
                                <Check className="h-4 w-4 text-blue-600" />
                            )}
                        </AriaSelectItem>
                    ))}
                </SelectPopover>
                {error && (
                    <p className="text-xs text-red-600">{error}</p>
                )}
            </div>
        </SelectProvider>
    );
}

