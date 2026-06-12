/**
 * P10-1: Vitest 全局 setup
 *  - 引入 @testing-library/jest-dom 扩展 expect
 *  - 提供 IndexedDB shim (用 fake-indexeddb)
 *  - matchMedia polyfill (Antd Descriptions / Timeline 在 jsdom 下使用)
 *  - MSW server: 让组件 / hook 单测可以走真实 service 路径
 */
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from '../mocks/server';

beforeAll(() => {
  // 静默未匹配请求, 避免单测里 fetch 到真实后端被打断
  server.listen({ onUnhandledRequest: 'warn' });
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}
