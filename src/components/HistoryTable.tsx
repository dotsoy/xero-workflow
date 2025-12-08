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
import { Download, Trash2 } from 'lucide-react';
import { storage } from '@/lib/storage';
import { generateXeroCSV, downloadCSV } from '@/lib/csv';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { useToast } from '@/components/ui/Toast';
import type { XeroBill } from '@/lib/types';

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
            const colors = {
                draft: 'bg-gray-100 text-gray-800',
                extracted: 'bg-blue-100 text-blue-800',
                exported: 'bg-green-100 text-green-800'
            };
            return (
                <span className={`px-2 py-1 rounded text-xs font-medium ${colors[status]}`}>
                    {status}
                </span>
            );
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
            <div className="text-center py-12">
                <p className="text-gray-500">No bills extracted yet.</p>
                <p className="text-sm text-gray-400 mt-2">
                    Open Gmail and use the extension to extract bills.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold">
                    {bills.length} Bill{bills.length !== 1 ? 's' : ''}
                </h2>
	                <Button onClick={handleExportAll} disabled={isExportingAll}>
	                    <Download className="h-4 w-4 mr-2" />
	                    {isExportingAll ? 'Exporting…' : `Export All (${bills.length})`}
	                </Button>
            </div>

            <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                    <thead className="bg-gray-50 border-b">
                        {table.getHeaderGroups().map(headerGroup => (
                            <tr key={headerGroup.id}>
                                {headerGroup.headers.map(header => (
                                    <th
                                        key={header.id}
                                        className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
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
                    <tbody className="bg-white divide-y divide-gray-200">
                        {table.getRowModel().rows.map(row => (
                            <tr key={row.id} className="hover:bg-gray-50">
                                {row.getVisibleCells().map(cell => (
                                    <td key={cell.id} className="px-4 py-3 text-sm">
                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
