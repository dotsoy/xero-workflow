import type { ExtractionResult } from '@/lib/types';
import type { GmailAPIContent } from '@/lib/gmail-api-parser';
import { Stack, Paper, Button, Badge, Loader, Center, Text, Group, TextInput, NumberInput, Grid, Alert, ActionIcon, Box, Divider } from '@mantine/core';
import { ArrowLeft, AlertTriangle, RefreshCw, FileSpreadsheet, Download, Copy, Check } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useState } from 'react';

// ============================================================================
// Constants & Helpers
// ============================================================================

interface RequiredFieldConfig {
    key: keyof ExtractionResult;
    label: string;
    type: 'text' | 'number';
    placeholder?: string;
}

const REQUIRED_FIELD_CONFIG: RequiredFieldConfig[] = [
    { key: 'contactName', label: 'Contact Name', type: 'text', placeholder: 'Vendor name' },
    { key: 'invoiceNumber', label: 'Invoice Number', type: 'text', placeholder: 'Invoice number' },
    { key: 'date', label: 'Invoice Date', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'dueDate', label: 'Due Date', type: 'text', placeholder: 'YYYY-MM-DD' },
    { key: 'quantity', label: 'Quantity', type: 'number', placeholder: 'e.g. 1' },
    { key: 'unitAmount', label: 'Unit Amount', type: 'number', placeholder: 'e.g. 100.00' },
    { key: 'accountCode', label: 'Account Code', type: 'text', placeholder: 'Xero account code' },
    { key: 'taxType', label: 'Tax Type', type: 'text', placeholder: 'Xero tax type' }
];

function isRequiredFieldFilled(key: keyof ExtractionResult, bill: ExtractionResult): boolean {
    const value = (bill as any)[key];
    if (key === 'quantity' || key === 'unitAmount') {
        if (value === undefined || value === null) return false;
        const num = typeof value === 'number' ? value : Number(value);
        return !Number.isNaN(num) && num > 0;
    }
    if (typeof value === 'string') return value.trim().length > 0;
    return value !== undefined && value !== null;
}

function escapeCsv(value: string): string {
    if (!value) return '';
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
        return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
}

// ============================================================================
// Component
// ============================================================================

interface BillDetailsProps {
    isLoading: boolean;
    error: Error | null;
    bill: ExtractionResult | null;
    gmailContent: GmailAPIContent | null;
    onUpdateBill: (bill: ExtractionResult) => void;
    onBack: () => void;
    onRetry: () => void;
    onDownloadPdf: (attachmentId: string, filename: string) => void;
}

export function BillDetails({
    isLoading,
    error,
    bill,
    gmailContent,
    onUpdateBill,
    onBack,
    onRetry,
    onDownloadPdf
}: BillDetailsProps) {
    const [copiedField, setCopiedField] = useState<string | null>(null);

    const handleRequiredFieldChange = (key: keyof ExtractionResult, value: string | number) => {
        if (!bill) return;
        const updated = { ...bill };
        if (key === 'quantity' || key === 'unitAmount' || key === 'total' || key === 'taxAmount') {
            const num = typeof value === 'number' ? value : parseFloat(value as string);
            (updated as any)[key] = isNaN(num) ? undefined : num;
        } else {
            (updated as any)[key] = value;
        }
        onUpdateBill(updated);
    };

    const handleCopyCsv = async (type: 'header' | 'row') => {
        if (!bill) return;

        let textCallback = '';
        if (type === 'header') {
            textCallback = '*ContactName,EmailAddress,POAddressLine1,POAddressLine2,POAddressLine3,POAddressLine4,POCity,PORegion,POPostalCode,POCountry,*InvoiceNumber,Reference,*InvoiceDate,*DueDate,Total,InventoryItemCode,Description,*Quantity,*UnitAmount,Discount,*AccountCode,*TaxType,TaxAmount,TrackingName1,TrackingOption1,TrackingName2,TrackingOption2,Currency';
        } else {
            const fields = [
                bill.contactName, bill.emailAddress, bill.poAddressLine1, bill.poAddressLine2, bill.poAddressLine3, bill.poAddressLine4, bill.poCity, bill.poRegion, bill.poPostalCode, bill.poCountry,
                bill.invoiceNumber, bill.reference, bill.date, bill.dueDate, bill.total,
                bill.inventoryItemCode, bill.description, bill.quantity, bill.unitAmount, '',
                bill.accountCode, bill.taxType, bill.taxAmount,
                bill.trackingName1, bill.trackingOption1, bill.trackingName2, bill.trackingOption2,
                bill.currencyCode
            ];
            textCallback = fields.map(f => escapeCsv(String(f ?? ''))).join(',');
        }

        try {
            await navigator.clipboard.writeText(textCallback);
            setCopiedField(type);
            setTimeout(() => setCopiedField(null), 2000);
        } catch (err) {
            console.error('Failed to copy', err);
        }
    };

    if (isLoading) {
        return (
            <Center h="100%">
                <Paper shadow="sm" p="xl" radius="lg" withBorder style={{ maxWidth: 400 }}>
                    <Stack align="center" gap="lg">
                        <Loader size="lg" type="dots" />
                        <div>
                            <Text size="lg" fw={700} ta="center">Extracting Bill Data</Text>
                            <Text size="sm" c="dimmed" ta="center" mt="xs">
                                Analyzing email content and identifying bill fields...
                            </Text>
                        </div>
                    </Stack>
                </Paper>
            </Center>
        );
    }

    if (error) {
        return (
            <Center h="100%">
                <Paper shadow="sm" p="xl" radius="lg" withBorder style={{ maxWidth: 400 }}>
                    <Stack align="center" gap="lg">
                        <Box
                            style={{
                                width: 56,
                                height: 56,
                                borderRadius: '50%',
                                backgroundColor: 'var(--mantine-color-red-1)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <AlertTriangle size={28} color="var(--mantine-color-red-6)" />
                        </Box>
                        <div>
                            <Text size="lg" fw={700} ta="center">Extraction Failed</Text>
                            <Text size="sm" c="dimmed" ta="center" mt="xs">
                                {error.message}
                            </Text>
                        </div>
                        <Group gap="sm">
                            <Button variant="default" onClick={onBack}>
                                Go Back
                            </Button>
                            <Button variant="filled" onClick={onRetry} leftSection={<RefreshCw size={16} />}>
                                Retry
                            </Button>
                        </Group>
                    </Stack>
                </Paper>
            </Center>
        );
    }

    if (!bill) {
        return (
            <Center h="100%">
                <Stack align="center" gap="md">
                    <Text c="dimmed">No bill selected or extraction pending.</Text>
                    <Button variant="default" onClick={onBack}>
                        Go Back
                    </Button>
                </Stack>
            </Center>
        );
    }

    // Calculations for progress
    const totalRequiredCount = REQUIRED_FIELD_CONFIG.length;
    const filledRequiredCount = REQUIRED_FIELD_CONFIG.filter(f => isRequiredFieldFilled(f.key, bill)).length;
    const missingRequiredCount = totalRequiredCount - filledRequiredCount;

    // Low confidence fields
    const lowConfidenceFields = Object.entries(bill.confidence || {})
        .filter(([, score]) => typeof score === 'number' && score < 80);

    return (
        <Stack h="100%" gap={0}>
            {/* Header */}
            <Box p="md" style={{ borderBottom: '1px solid var(--mantine-color-gray-3)' }}>
                <Group>
                    <ActionIcon variant="subtle" size="lg" onClick={onBack}>
                        <ArrowLeft size={18} />
                    </ActionIcon>
                    <div style={{ flex: 1 }}>
                        <Text size="lg" fw={700}>Bill Details</Text>
                        {lowConfidenceFields.length > 0 && (
                            <Group gap={4} mt={4}>
                                <AlertTriangle size={14} color="var(--mantine-color-yellow-6)" />
                                <Text size="xs" c="yellow">
                                    Low confidence on {lowConfidenceFields.length} fields
                                </Text>
                            </Group>
                        )}
                    </div>
                </Group>
            </Box>

            <Box p="md" style={{ flex: 1, overflowY: 'auto' }}>
                <Stack gap="lg">
                    {/* Email Attachments */}
                    {gmailContent && gmailContent.attachments.length > 0 && (
                        <div>
                            <Text size="xs" tt="uppercase" fw={700} c="dimmed" mb="sm">
                                Attachments
                            </Text>
                            <Grid>
                                {gmailContent.attachments.map(att => (
                                    <Grid.Col key={att.id} span={6}>
                                        <Paper p="md" radius="md" withBorder>
                                            <Group gap="sm">
                                                <Box
                                                    style={{
                                                        width: 40,
                                                        height: 40,
                                                        borderRadius: 8,
                                                        backgroundColor: 'var(--mantine-color-red-1)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                    }}
                                                >
                                                    <Text size="xs" fw={700} c="red">PDF</Text>
                                                </Box>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <Text size="sm" fw={500} truncate>{att.filename}</Text>
                                                    <Text size="xs" c="dimmed">{(att.size / 1024).toFixed(0)} KB</Text>
                                                </div>
                                                <ActionIcon variant="subtle" onClick={() => onDownloadPdf(att.id, att.filename)}>
                                                    <Download size={16} />
                                                </ActionIcon>
                                            </Group>
                                        </Paper>
                                    </Grid.Col>
                                ))}
                            </Grid>
                        </div>
                    )}

                    {/* Bill Overview */}
                    <Paper shadow="sm" p="lg" radius="md" withBorder>
                        <Group gap="sm" mb="md">
                            <Box
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 8,
                                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <FileSpreadsheet size={20} color="white" />
                            </Box>
                            <Text size="md" fw={700}>Bill Overview</Text>
                        </Group>

                        <Grid gutter="md">
                            <Grid.Col span={6}>
                                <Text size="xs" fw={600} c="dimmed" mb={4}>Vendor</Text>
                                <Text size="sm" fw={500}>{bill.contactName}</Text>
                            </Grid.Col>
                            <Grid.Col span={6}>
                                <Text size="xs" fw={600} c="dimmed" mb={4}>Total</Text>
                                <Text size="sm" fw={700}>
                                    {formatCurrency(bill.total, bill.currencyCode)}
                                </Text>
                            </Grid.Col>
                        </Grid>

                        <Divider my="md" />

                        <div>
                            <Text size="xs" fw={600} c="dimmed" mb={4}>Description</Text>
                            <Text size="sm" c="dimmed">{bill.description}</Text>
                        </div>
                    </Paper>

                    {/* Editable Fields */}
                    <Paper shadow="sm" p="lg" radius="md" withBorder>
                        <Group justify="space-between" mb="md">
                            <Text size="md" fw={700}>Required Fields</Text>
                            <Badge color={missingRequiredCount === 0 ? 'teal' : 'yellow'} variant="light">
                                {missingRequiredCount === 0 ? 'Ready' : `${filledRequiredCount}/${totalRequiredCount}`}
                            </Badge>
                        </Group>

                        <Stack gap="md">
                            {REQUIRED_FIELD_CONFIG.map(field => {
                                const value = (bill as any)[field.key];
                                const filled = isRequiredFieldFilled(field.key, bill);

                                const InputComponent = field.type === 'number' ? NumberInput : TextInput;

                                return (
                                    <InputComponent
                                        key={field.key as string}
                                        label={field.label}
                                        placeholder={field.placeholder}
                                        value={value ?? ''}
                                        onChange={(val) => handleRequiredFieldChange(field.key, val as any)}
                                        error={!filled ? 'Required' : undefined}
                                        withAsterisk
                                        styles={{
                                            label: { fontWeight: 600 }
                                        }}
                                    />
                                );
                            })}
                        </Stack>
                    </Paper>

                    {/* Export Section */}
                    <Paper shadow="sm" p="lg" radius="md" withBorder>
                        <Text size="md" fw={700} mb="md">Export to Xero</Text>
                        <Grid gutter="sm">
                            <Grid.Col span={6}>
                                <Button
                                    variant="default"
                                    onClick={() => handleCopyCsv('header')}
                                    fullWidth
                                    leftSection={copiedField === 'header' ? <Check size={16} /> : <Copy size={16} />}
                                >
                                    Copy Header
                                </Button>
                            </Grid.Col>
                            <Grid.Col span={6}>
                                <Button
                                    variant="gradient"
                                    gradient={{ from: 'violet', to: 'grape', deg: 90 }}
                                    onClick={() => handleCopyCsv('row')}
                                    fullWidth
                                    leftSection={copiedField === 'row' ? <Check size={16} /> : <Copy size={16} />}
                                >
                                    Copy Row Data
                                </Button>
                            </Grid.Col>
                        </Grid>
                        <Text size="xs" c="dimmed" ta="center" mt="sm">
                            Copy header once, then copy row data for each bill to your CSV file.
                        </Text>
                    </Paper>

                    {/* Bottom spacing */}
                    <Box h={20} />
                </Stack>
            </Box>
        </Stack>
    );
}
