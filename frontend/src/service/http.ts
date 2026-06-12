/**
 * 统一 HTTP 客户端 (基于 fetch, 零依赖)
 *
 * 能力:
 * - 自动拼接 base + prefix + path
 * - 自动注入 Bearer token (从 authStore 读)
 * - 自动 401 → 尝试 refresh, 失败跳登录
 * - 自动注入 X-Request-Id (用于服务端日志关联)
 * - 超时控制 (AbortController + setTimeout)
 * - 业务错误归一化 (HttpError / BusinessError)
 * - 上传/下载 (FormData / Blob)
 * - 可注入 mock 实现 (USE_MOCK=true 时)
 */
import { RUNTIME_CONFIG } from '../config/env';
import { authStore } from './authStore';
import { ApiError, BIZ_CODE, NetworkError, TimeoutError, AbortError } from './errors';

export interface RequestOptions {
  /** HTTP method, 默认 GET */
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD';
  /** query 字符串, 自动序列化 */
  query?: Record<string, unknown> | object;
  /** body, object 会 JSON 序列化, FormData/Blob 直传 */
  body?: unknown;
  /** headers 追加, 默认 Content-Type 已处理 */
  headers?: Record<string, string>;
  /** 超时 ms, 默认 15000 */
  timeoutMs?: number;
  /** 外部 AbortSignal */
  signal?: AbortSignal;
  /** 是否跳过鉴权 (用于 /auth/login) */
  noAuth?: boolean;
  /** 自定义错误消息 (覆盖服务端 message) */
  errorMessage?: string;
  /** 是否跳过全局错误 toast (silent 模式) */
  silent?: boolean;
  /** P1-4: 响应 data 的运行时 schema 校验函数 (zod safeParse) */
  validate?: (data: unknown, requestId?: string) => unknown;
}

/** 通用业务响应包装 (与后端对齐) */
export interface ApiEnvelope<T> {
  code: number;
  message: string;
  data: T;
  requestId?: string;
}

export type RawResponse<T> = T | ApiEnvelope<T>;

interface InternalState {
  /** 401 后正在刷新, 避免并发请求重复触发 */
  refreshing: Promise<string | null> | null;
  /** 监听 token 变更的回调 (业务模块可注入跳转登录) */
  onUnauthorized?: () => void;
  /** 监听错误的回调 (业务模块可注入全局 toast) */
  onError?: (err: ApiError) => void;
}

const state: InternalState = {
  refreshing: null,
};

// ============ 拦截器: 鉴权 + 错误 ============

async function applyAuthHeader(headers: Record<string, string>, noAuth?: boolean): Promise<void> {
  if (noAuth) return;
  const auth = authStore.read();
  if (!auth) return;
  // 即将过期, 提前刷新
  if (authStore.isAccessExpiringSoon(60)) {
    const newToken = await ensureFreshToken();
    if (newToken) headers['Authorization'] = `Bearer ${newToken}`;
    else headers['Authorization'] = `Bearer ${auth.accessToken}`;
  } else {
    headers['Authorization'] = `Bearer ${auth.accessToken}`;
  }
}

async function ensureFreshToken(): Promise<string | null> {
  if (state.refreshing) return state.refreshing;
  const auth = authStore.read();
  if (!auth) return null;
  state.refreshing = (async () => {
    try {
      // 后端约定: POST /auth/refresh body: { refreshToken }
      const res = await fetch(RUNTIME_CONFIG.fullApiUrl + '/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: auth.refreshToken }),
      });
      if (!res.ok) {
        authStore.clear();
        state.onUnauthorized?.();
        return null;
      }
      const json = (await res.json()) as ApiEnvelope<{ accessToken: string; refreshToken: string; expiresIn: number }>;
      const next: typeof auth = {
        ...auth,
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken || auth.refreshToken,
        expiresAt: Date.now() + json.data.expiresIn * 1000,
      };
      authStore.write(next);
      return next.accessToken;
    } catch {
      return null;
    } finally {
      state.refreshing = null;
    }
  })();
  return state.refreshing;
}

// ============ 拦截器接口 (供业务模块扩展) ============

export const interceptors = {
  setOnUnauthorized(fn: () => void) {
    state.onUnauthorized = fn;
  },
  setOnError(fn: (err: ApiError) => void) {
    state.onError = fn;
  },
};

// ============ URL 拼接 ============

function buildUrl(path: string, query?: Record<string, unknown>): string {
  // 绝对路径直接返回, 否则拼 base
  const url = path.startsWith('http')
    ? path
    : RUNTIME_CONFIG.fullApiUrl + (path.startsWith('/') ? path : '/' + path);

  if (!query) return url;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) {
      v.forEach((item) => sp.append(k, String(item)));
    } else {
      sp.append(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `${url}${url.includes('?') ? '&' : '?'}${qs}` : url;
}

function genRequestId(): string {
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============ 主入口 ============

export async function request<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    query,
    body,
    headers = {},
    timeoutMs = 15000,
    signal,
    noAuth,
  } = opts;

  const url = buildUrl(path, query as Record<string, unknown>);
  const reqId = genRequestId();
  const finalHeaders: Record<string, string> = {
    'X-Request-Id': reqId,
    ...headers,
  };

  // 鉴权 (refresh 后)
  await applyAuthHeader(finalHeaders, noAuth);

  // body 处理
  let reqBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData || body instanceof Blob || body instanceof ArrayBuffer) {
      reqBody = body;
      // multipart 不设 Content-Type, 由浏览器加 boundary
    } else if (typeof body === 'string') {
      reqBody = body;
    } else {
      reqBody = JSON.stringify(body);
      if (!finalHeaders['Content-Type']) finalHeaders['Content-Type'] = 'application/json; charset=utf-8';
    }
  } else if (method !== 'GET' && method !== 'HEAD' && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json; charset=utf-8';
  }

  // 超时
  const controller = new AbortController();
  const onSignalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onSignalAbort);
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: finalHeaders,
      body: reqBody,
      signal: controller.signal,
      credentials: 'omit',
      mode: 'cors',
    });
  } catch (err) {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onSignalAbort);
    if (controller.signal.aborted) {
      if (signal?.aborted) throw new AbortError();
      throw new TimeoutError(timeoutMs);
    }
    throw new NetworkError(err instanceof Error ? err.message : '网络请求失败', err);
  }
  clearTimeout(timer);
  if (signal) signal.removeEventListener('abort', onSignalAbort);

  // 204 No Content
  if (res.status === 204) {
    return undefined as T;
  }

  // 解析响应
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  let payload: unknown;
  if (isJson) {
    try {
      payload = await res.json();
    } catch (err) {
      throw new ApiError({
        kind: 'parse',
        status: res.status,
        code: 0,
        message: '响应解析失败 (非合法 JSON)',
        requestId: reqId,
        body: await res.text().catch(() => undefined),
        cause: err,
      });
    }
  } else {
    // 非 JSON (可能 HTML 错误页 / 文本)
    const text = await res.text();
    payload = text;
  }

  // 401 → 尝试 refresh 一次, 然后重发 (重发时显式带新 token, 避免循环)
  if (res.status === 401 && !noAuth) {
    const newToken = await ensureFreshToken();
    if (newToken) {
      // 重发一次, 显式携带新 token 跳过 applyAuthHeader 的二次刷新判断
      return request<T>(path, {
        ...opts,
        noAuth: true,
        headers: { ...(opts.headers || {}), Authorization: `Bearer ${newToken}` },
      });
    }
    state.onUnauthorized?.();
    throw new ApiError({
      kind: 'http',
      status: 401,
      code: BIZ_CODE.UNAUTHORIZED,
      message: '未登录或登录已过期',
      requestId: reqId,
      body: payload,
    });
  }

  // 4xx/5xx
  if (!res.ok) {
    const env = isJson ? (payload as ApiEnvelope<unknown>) : null;
    const code = env?.code ?? res.status;
    const message = env?.message ?? res.statusText ?? '请求失败';
    const apiErr = new ApiError({
      kind: 'http',
      status: res.status,
      code,
      message,
      requestId: reqId,
      body: payload,
    });
    if (!opts.silent) state.onError?.(apiErr);
    throw apiErr;
  }

  // 2xx 业务错误 (code != 0)
  if (isJson) {
    const env = payload as ApiEnvelope<T>;
    if (env && typeof env === 'object' && 'code' in env) {
      if (env.code !== BIZ_CODE.SUCCESS) {
        const apiErr = new ApiError({
          kind: 'business',
          status: res.status,
          code: env.code,
          message: env.message || '业务错误',
          requestId: env.requestId ?? reqId,
          body: payload,
        });
        if (!opts.silent) state.onError?.(apiErr);
        throw apiErr;
      }
      // P1-4: 运行时 schema 校验
      if (opts.validate) {
        return opts.validate(env.data, env.requestId ?? reqId) as T;
      }
      return env.data;
    }
  }

  return payload as T;
}

// ============ 便捷方法 ============

export const http = {
  get: <T = unknown>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T = unknown>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  put: <T = unknown>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T = unknown>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T = unknown>(path: string, opts?: Omit<RequestOptions, 'method'>) =>
    request<T>(path, { ...opts, method: 'DELETE' }),
};

// 默认导出
export default http;
