import { AppShell, NavLink, Badge, ActionIcon, Group, Text, Box } from '@mantine/core';
import {
    LayoutDashboard,
    Settings,
    Mail,
    Plus
} from 'lucide-react';

interface AppLayoutProps {
    children: React.ReactNode;
    sidebar?: React.ReactNode;
    isSettingsOpen?: boolean;
    onToggleSettings?: () => void;
    onConnect?: () => void;
    isConnected?: boolean;
}

export function AppLayout({
    children,
    onToggleSettings,
    onConnect,
    isConnected = false
}: AppLayoutProps) {
    return (
        <AppShell
            header={{ height: 0 }}
            navbar={{
                width: 280,
                breakpoint: 'sm',
            }}
            padding="md"
        >
            <AppShell.Navbar p="md">
                {/* Logo Area */}
                <AppShell.Section>
                    <Group gap="sm" mb="xl">
                        <Box
                            style={{
                                width: 44,
                                height: 44,
                                borderRadius: '12px',
                                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Mail size={24} color="white" />
                        </Box>
                        <Text size="xl" fw={800}>
                            Xero<Text span c="violet" inherit>Flow</Text>
                        </Text>
                    </Group>
                </AppShell.Section>

                {/* Navigation */}
                <AppShell.Section grow>
                    <Text size="xs" tt="uppercase" fw={700} c="dimmed" mb="xs">
                        Workspace
                    </Text>
                    <NavLink
                        label="Emails & Bills"
                        leftSection={<LayoutDashboard size={20} />}
                        active
                        variant="filled"
                    />
                </AppShell.Section>

                {/* Footer */}
                <AppShell.Section>
                    {isConnected ? (
                        <Badge
                            size="lg"
                            variant="light"
                            color="teal"
                            fullWidth
                            leftSection={
                                <Box
                                    style={{
                                        width: 8,
                                        height: 8,
                                        borderRadius: '50%',
                                        backgroundColor: 'var(--mantine-color-teal-6)',
                                    }}
                                />
                            }
                        >
                            Gmail Connected
                        </Badge>
                    ) : (
                        <NavLink
                            label="Connect Gmail"
                            leftSection={<Plus size={20} />}
                            onClick={onConnect}
                            variant="filled"
                            color="violet"
                        />
                    )}

                    <NavLink
                        label="Settings"
                        leftSection={<Settings size={20} />}
                        onClick={onToggleSettings}
                        mt="sm"
                    />
                </AppShell.Section>
            </AppShell.Navbar>

            <AppShell.Main>
                {children}
            </AppShell.Main>
        </AppShell>
    );
}
