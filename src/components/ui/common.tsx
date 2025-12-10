import React from 'react';
import { Box, Text } from '@mantine/core';

// Re-export Mantine components with compatible interface for backward compatibility
export { Button, type ButtonProps } from '@mantine/core';
export { Card } from '@mantine/core';
export { Badge } from '@mantine/core';
export { Loader as LoadingSpinner } from '@mantine/core';
export { Select as LabelSelect } from '@mantine/core';

// Export additional commonly used Mantine components
export { Paper, Stack, Group, Text, TextInput, NumberInput, Textarea, ActionIcon, Divider, Box } from '@mantine/core';

// Card sub-components for backward compatibility
export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
    return <Box p="md" style={{ borderBottom: '1px solid var(--mantine-color-gray-3)' }} className={className}>{children}</Box>;
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
    return <Text size="lg" fw={600} className={className}>{children}</Text>;
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
    return <Box p="md" className={className}>{children}</Box>;
}
