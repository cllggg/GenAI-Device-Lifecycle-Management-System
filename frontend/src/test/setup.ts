/**
 * P10-1: Vitest 全局 setup
 *  - 引入 @testing-library/jest-dom 扩展 expect
 *  - 提供 IndexedDB shim (用 fake-indexeddb)
 *  - matchMedia polyfill (Antd Descriptions / Timeline 在 jsdom 下使用)
 */
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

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
