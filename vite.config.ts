import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { tamaguiPlugin } from '@tamagui/vite-plugin';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [
		react(),
		tamaguiPlugin({
			config: './src/tamagui.config.ts',
			components: ['tamagui'],
		}),
	],
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
	// Tauri expects a fixed port, fail if that port is not available
	server: {
		port: 5173,
		strictPort: true,
	},
	// Tauri uses the same clearScreen option
	clearScreen: false,
	// Env variables starting with TAURI_ are automatically exposed
	envPrefix: ['VITE_', 'TAURI_'],
	build: {
		// Tauri uses Chromium on Windows and WebKit on macOS and Linux
		target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
		// don't minify for debug builds
		minify: process.env.TAURI_ENV_DEBUG ? false : 'esbuild',
		// produce sourcemaps for debug builds
		sourcemap: !!process.env.TAURI_ENV_DEBUG,
	},
});
