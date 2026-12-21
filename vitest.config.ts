import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    vue({
      // Keep images from public/ like "/assets/img/..." as plain paths, which Vitest cannot load as files on Windows
      template: { transformAssetUrls: { includeAbsolute: false } },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    // Scope collection to the unit dir so Playwright e2e specs under tests/e2e
    // are never picked up.
    include: ['tests/unit/**/*.spec.ts'],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
