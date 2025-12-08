import { useQuery } from '@tanstack/react-query';
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    flexRender,
    createColumnHelper,
    type SortingState,
    type ColumnFiltersState
} from '@tanstack/react-table';
import { useState } from 'react';
import { Download, Trash2, FileSpreadsheet } from 'lucide-react';
import { Button as AriaButton } from '@ariakit/react';
import { storage } from '@/lib/storage';
import { generateXeroCSV, downloadCSV } from '@/lib/csv';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { useToast } from '@/components/ExtractionView';
import type { XeroBill } from '@/lib/types';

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

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <div className={cn('rounded-xl border border-slate-200 bg-white shadow-sm', className)}>
            {children}
        </div>
    );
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

function LoadingSpinner({ className }: { className?: string }) {
    return (
        <div className={cn('flex items-center justify-center', className)}>
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
        </div>
    );
}

const columnHelper = createColumnHelper<XeroBill>();

const columns = [
    columnHelper.accessor('date', {
        header: 'Date',
        cell: info => formatDate(info.getValue())
    }),
    columnHelper.accessor('contactName', {
        header: 'Vendor',
        cell: info => info.getValue()
    }),
    columnHelper.accessor('invoiceNumber', {
        header: 'Invoice #',
        cell: info => info.getValue()
    }),
    columnHelper.accessor('total', {
        header: 'Amount',
        cell: info => formatCurrency(info.getValue(), info.row.original.currencyCode)
    }),
    columnHelper.accessor('status', {
        header: 'Status',
        cell: info => {
            const status = info.getValue();
            const variants: Record<string, 'secondary' | 'default' | 'success'> = {
                draft: 'secondary',
                extracted: 'default',
                exported: 'success'
            };
            return <Badge variant={variants[status]}>{status}</Badge>;
        }
    }),
    columnHelper.display({
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
            <div className="flex gap-2">
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                        const csv = generateXeroCSV([row.original]);
                        downloadCSV(csv, `xero-bill-${row.original.invoiceNumber}.csv`);
                        storage.updateBillStatus(row.original.id, 'exported');
                    }}
                >
                    <Download className="h-4 w-4" />
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => storage.deleteBill(row.original.id)}
                >
                    <Trash2 className="h-4 w-4 text-red-600" />
                </Button>
            </div>
        )
    })
];

export function HistoryTable() {
    const [sorting, setSorting] = useState<SortingState>([]);
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
	    const [isExportingAll, setIsExportingAll] = useState(false);
	    const { showToast } = useToast();

    const { data: bills = [], isLoading } = useQuery({
        queryKey: ['bills'],
        queryFn: () => storage.getBills(),
        refetchInterval: 2000
    });

    const table = useReactTable({
        data: bills,
        columns,
        state: {
            sorting,
            columnFilters
        },
        onSortingChange: setSorting,
        onColumnFiltersChange: setColumnFilters,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel()
    });

	    const handleExportAll = () => {
	        if (!bills.length) return;
	        setIsExportingAll(true);
	        try {
	            const csv = generateXeroCSV(bills);
	            downloadCSV(csv, `xero-bills-${new Date().toISOString().split('T')[0]}.csv`);
	            showToast('success', `Exported ${bills.length} bill${bills.length !== 1 ? 's' : ''} to CSV`);
	        } catch (error: any) {
	            console.error('[GmailToXero] [History] Failed to export all bills', error);
	            showToast('error', 'Failed to export CSV. Please try again.');
	        } finally {
	            setIsExportingAll(false);
	        }
	    };

    if (isLoading) {
        return <LoadingSpinner className="py-12" />;
    }

    if (bills.length === 0) {
        return (
            <Card className="mx-4 my-8">
                <CardContent className="flex flex-col items-center justify-center py-12">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 mb-4">
                        <FileSpreadsheet className="h-6 w-6 text-slate-400" />
                    </div>
                    <p className="text-slate-600 font-medium">No bills extracted yet</p>
                    <p className="text-sm text-slate-400 mt-1">
                        Open Gmail and use the extension to extract bills.
                    </p>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="space-y-4 p-4">
            <div className="flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600">
                        <FileSpreadsheet className="h-4 w-4 text-white" />
                    </div>
                    <div>
                        <h2 className="text-base font-semibold text-slate-900">
                            {bills.length} Bill{bills.length !== 1 ? 's' : ''}
                        </h2>
                        <p className="text-xs text-slate-500">Ready for export to Xero</p>
                    </div>
                </div>
                <Button onClick={handleExportAll} disabled={isExportingAll}>
                    <Download className="h-4 w-4" />
                    {isExportingAll ? 'Exporting…' : 'Export All'}
                </Button>
            </div>

            <Card>
                <div className="overflow-hidden rounded-xl">
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            {table.getHeaderGroups().map(headerGroup => (
                                <tr key={headerGroup.id}>
                                    {headerGroup.headers.map(header => (
                                        <th
                                            key={header.id}
                                            className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider"
                                        >
                                            {header.isPlaceholder
                                                ? null
                                                : flexRender(
                                                    header.column.columnDef.header,
                                                    header.getContext()
                                                )}
                                        </th>
                                    ))}
                                </tr>
                            ))}
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                            {table.getRowModel().rows.map(row => (
                                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                                    {row.getVisibleCells().map(cell => (
                                        <td key={cell.id} className="px-4 py-3 text-sm text-slate-700">
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
