import { fileURLToPath, URL } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { precompileI18n } from './scripts/precompile-i18n';

export default defineConfig(({ command }) => ({
  plugins: [vue(), precompileI18n()],
  define: command === 'build' ? { __INTLIFY_DROP_MESSAGE_COMPILER__: true } : {},
  resolve: {
    alias: {
      ...(command === 'build'
        ? { 'vue-i18n': 'vue-i18n/dist/vue-i18n.runtime.esm-bundler.js' }
        : {}),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 4200,
    strictPort: true,
    proxy: {
      '/actuator': { target: 'http://localhost:8080', changeOrigin: true },
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4200,
    strictPort: true,
  },
}));
