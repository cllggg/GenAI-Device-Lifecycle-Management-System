/**
 * MSW 浏览器端 worker 入口 (dev 环境使用)
 * 仅当 VITE_USE_MOCK !== 'false' 时调用 start()
 */
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { RUNTIME_CONFIG } from '../config/env';

export const worker = setupWorker(...handlers);

export async function startMockWorker(): Promise<void> {
  if (!RUNTIME_CONFIG.useMock) return;
  // readyOnLoad: 业务模块可以在并行 import 时安全 await
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
    quiet: false,
  });
  // eslint-disable-next-line no-console
  console.info('[MSW] mock worker started, all API requests are intercepted.');
}
