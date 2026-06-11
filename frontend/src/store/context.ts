/**
 * StoreContext 单例 (从 store/index.tsx 抽离, 避免 react-refresh 误判)
 *
 * StoreApi 完整类型在 store/index.tsx 中定义, 此处只声明 Context 占位.
 * 为打破"组件文件不应 export 非组件"规则 + 避免循环依赖, 使用 type-only import.
 */
import { createContext } from 'react';
import type { StoreApi } from './index';

export const StoreContext = createContext<StoreApi | null>(null);
