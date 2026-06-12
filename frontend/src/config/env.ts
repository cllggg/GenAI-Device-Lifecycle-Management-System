/**
 * 全局环境配置 (单点 import, 避免散落的 import.meta.env)
 * - 提供默认值, 防止 .env 缺失时 build 失败
 * - 通过 Vite DefinePlugin 在 build 时替换
 *
 * 注意: env 变量类型由 vite/client 全局 ImportMetaEnv 提供, 此处不重复声明
 */

/** 解析后的运行时配置 (供 service 读取) */
export interface RuntimeConfig {
  apiBaseUrl: string;
  apiPrefix: string;
  fullApiUrl: string;       // apiBaseUrl + apiPrefix
  wsUrl: string;
  useMock: boolean;
  copilotTimeoutMs: number;
  copilotStreaming: boolean;
}

function num(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bool(v: string | undefined, fallback: boolean): boolean {
  if (v === undefined) return fallback;
  return v === 'true' || v === '1';
}

export const RUNTIME_CONFIG: RuntimeConfig = (() => {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
  const apiPrefix = import.meta.env.VITE_API_PREFIX || '/api/v1';
  return {
    apiBaseUrl,
    apiPrefix,
    fullApiUrl: apiBaseUrl + apiPrefix,
    wsUrl: import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws',
    useMock: bool(import.meta.env.VITE_USE_MOCK, true),
    copilotTimeoutMs: num(import.meta.env.VITE_COPILOT_TIMEOUT_MS, 30000),
    copilotStreaming: bool(import.meta.env.VITE_COPILOT_STREAMING, true),
  };
})();
