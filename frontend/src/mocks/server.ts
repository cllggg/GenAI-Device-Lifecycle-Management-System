/**
 * MSW Node.js server 入口 (vitest 集成测试使用)
 */
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export const server = setupServer(...handlers);
