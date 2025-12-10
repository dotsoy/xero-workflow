import type { GmailMessageSummary } from '@/services/gmail';
import { Card, Avatar, Group, Stack, Text, Select, ActionIcon, Loader, Center, Box } from '@mantine/core';
import { Inbox, RefreshCw, Clock } from 'lucide-react';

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
        <Stack h="100%" gap={0}>
            {/* Header */}
            <Box p="md" style={{ borderBottom: '1px solid var(--mantine-color-gray-3)' }}>
                <Group justify="space-between">
                    <Group>
                        <Box
                            style={{
                                width: 4,
                                height: 40,
                                borderRadius: 4,
                                background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)',
                            }}
                        />
                        <div>
                            <Text size="xl" fw={800}>Inbox</Text>
                            <Text size="sm" c="dimmed">{messages?.length || 0} messages</Text>
                        </div>
                    </Group>
                    <Group gap="xs">
                        <Select
                            value={labelFilter}
                            onChange={(value) => onLabelFilterChange(value || 'INBOX')}
                            data={labelOptions.map(opt => ({ value: opt.value, label: opt.label }))}
                            w={140}
                        />
                        <ActionIcon
                            variant="subtle"
                            size="lg"
                            onClick={onRefresh}
                            title="Refresh emails"
                        >
                            <RefreshCw size={18} />
                        </ActionIcon>
                    </Group>
                </Group>
            </Box>

            {/* List Content */}
            {isLoading ? (
                <Center flex={1}>
                    <Stack align="center" gap="md">
                        <Loader size="lg" type="dots" />
                        <Text c="dimmed">Syncing with Gmail...</Text>
                    </Stack>
                </Center>
            ) : (
                <Box p="md" style={{ flex: 1, overflowY: 'auto' }}>
                    <Stack gap="md">
                        {messages?.map((msg) => (
                            <Card
                                key={msg.id}
                                shadow="sm"
                                padding="lg"
                                radius="md"
                                withBorder
                                style={{ cursor: 'pointer', transition: 'all 0.2s' }}
                                onClick={() => onSelectMessage(msg.id)}
                                className="email-card"
                            >
                                <Group justify="space-between" mb="xs">
                                    <Group>
                                        <Avatar
                                            color="violet"
                                            radius="xl"
                                            size="md"
                                        >
                                            {msg.from.charAt(0).toUpperCase()}
                                        </Avatar>
                                        <Text fw={600}>{msg.from}</Text>
                                    </Group>
                                    <Group gap={4}>
                                        <Clock size={14} />
                                        <Text size="sm" c="dimmed">
                                            {new Date(Number(msg.internalDate)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                        </Text>
                                    </Group>
                                </Group>

                                <Stack gap={4} pl={48}>
                                    <Text fw={600} lineClamp={1}>
                                        {msg.subject || '(No Subject)'}
                                    </Text>
                                    <Text size="sm" c="dimmed" lineClamp={2}>
                                        {msg.snippet}
                                    </Text>
                                </Stack>
                            </Card>
                        ))}

                        {messages?.length === 0 && (
                            <Center py={80}>
                                <Stack align="center" gap="md">
                                    <Avatar size={80} radius="xl" color="gray" variant="light">
                                        <Inbox size={40} />
                                    </Avatar>
                                    <div>
                                        <Text size="lg" fw={700} ta="center">No emails found</Text>
                                        <Text size="sm" c="dimmed" ta="center">Try changing the filter or refreshing.</Text>
                                    </div>
                                </Stack>
                            </Center>
                        )}
                    </Stack>
                </Box>
            )}

            <style>{`
                .email-card:hover {
                    transform: translateY(-2px);
                    box-shadow: var(--mantine-shadow-md);
                }
            `}</style>
        </Stack>
    );
}
