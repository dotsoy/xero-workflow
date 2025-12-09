import { createTamagui } from '@tamagui/core';
import { config } from '@tamagui/config/v3';

// Create and export the Tamagui configuration
// This uses the default v3 config which includes:
// - Light and dark themes
// - Default fonts, colors, and tokens
// - Responsive breakpoints
// - Animation drivers

export const tamaguiConfig = createTamagui(config);

// Export types for TypeScript support
export type TamaguiConfig = typeof tamaguiConfig;

// Make the types available globally
declare module '@tamagui/core' {
    interface TamaguiCustomConfig extends TamaguiConfig {}
}

export default tamaguiConfig;

