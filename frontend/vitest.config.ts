/// <reference types="vitest" />
import { defineConfig } from 'vite';

/**
 * P10-1 Vitest 配置
 *  - 复用 vite 的 esm 解析
 *  - jsdom 环境: hooks/组件测试
 *  - 单测排除: e2e 目录, build 产物
 */
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['node_modules', 'dist', 'e2e'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.spec.{ts,tsx}',
        'src/main.tsx',
        'src/**/*.d.ts',
        'src/mocks/**',
        'src/types/**',
      ],
    },
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
