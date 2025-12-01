import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { crx, defineManifest } from '@crxjs/vite-plugin';
import manifest from './manifest.json';
import path from 'path';

const manifestConfig = defineManifest(manifest as any);

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [
		react(),
		crx({ manifest: manifestConfig }),
	],
	resolve: {
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
	server: {
		port: 5173,
		strictPort: true,
		hmr: {
			port: 5173,
		},
	},
	// 为了方便在 Chrome 扩展中调试：
	// 1. 关闭构建时的压缩/混淆（minify: false）
	// 2. 打开 sourcemap，能在 DevTools 中直接映射到源码
	build: {
		minify: false,
		sourcemap: true,
	},
});
