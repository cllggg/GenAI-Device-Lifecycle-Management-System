/**
 * useApiQuery: 极简的 useQuery 风格 hook
 *
 * 特性:
 *   - 自动管理 loading / data / error 状态
 *   - key 缓存 (相同 key 在 mount 期间共用同一份数据)
 *   - 组件 unmount 时自动中止请求
 *   - 主动 refetch / invalidate
 *
 * 与 react-query 的差异 (故意保持极简, 不引入依赖):
 *   - 没有 staleTime/gcTime 精细控制
 *   - 没有分页游标协议 (由调用方自己 query 决定)
 *   - 没有自动 refetch on focus
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../service/errors';

export type QueryStatus = 'idle' | 'loading' | 'success' | 'error';

export interface QueryResult<T> {
  data: T | undefined;
  error: ApiError | undefined;
  status: QueryStatus;
  /** 距离上次成功响应多少毫秒 (实时) */
  ageMs: number | undefined;
  refetch: () => Promise<void>;
  /** 强制 invalidate 缓存 (下一次 hook 重新拉取) */
  invalidate: () => void;
}

// 模块级缓存
export const cache = new Map<string, { ts: number; data: unknown; status: QueryStatus; error?: ApiError }>();
export const subscribers = new Map<string, Set<() => void>>();

function notify(key: string) {
  const subs = subscribers.get(key);
  if (subs) subs.forEach((cb) => cb());
}

export function getCached<T>(key: string): QueryResult<T>['data'] {
  return cache.get(key)?.data as T | undefined;
}

export function setCached<T>(key: string, data: T) {
  cache.set(key, { ts: Date.now(), data, status: 'success' });
  notify(key);
}

export function invalidateKey(key: string) {
  cache.delete(key);
  notify(key);
}

export function invalidatePrefix(prefix: string) {
  let n = 0;
  for (const k of Array.from(cache.keys())) {
    if (k.startsWith(prefix)) {
      cache.delete(k);
      n++;
    }
  }
  if (n > 0) notify(prefix);
}

export interface UseApiQueryOptions {
  /** 启用条件, false 时不发起请求 */
  enabled?: boolean;
  /** 缓存键, 用于跨实例共享数据 */
  cacheKey?: string;
  /** 成功回调 (用于副作用) */
  onSuccess?: (data: unknown) => void;
  /** 失败回调 */
  onError?: (err: ApiError) => void;
  /** 同一 key 已有缓存时, 是否立即订阅而不重新拉取 (默认 true) */
  useCache?: boolean;
}

export function useApiQuery<T>(
  fetcher: () => Promise<T>,
  deps: React.DependencyList = [],
  options: UseApiQueryOptions = {},
): QueryResult<T> {
  const { enabled = true, cacheKey, onSuccess, onError, useCache = true } = options;
  const [data, setData] = useState<T | undefined>(() =>
    cacheKey && useCache ? (cache.get(cacheKey)?.data as T | undefined) : undefined,
  );
  const [error, setError] = useState<ApiError | undefined>(undefined);
  const [status, setStatus] = useState<QueryStatus>(() => {
    if (cacheKey && useCache && cache.has(cacheKey)) return cache.get(cacheKey)!.status;
    return 'idle';
  });
  const [ageMs, setAgeMs] = useState<number | undefined>(() => {
    if (cacheKey && useCache && cache.has(cacheKey)) return Date.now() - cache.get(cacheKey)!.ts;
    return undefined;
  });

  // 同步最新回调到 ref (避免 stale closure, 这是 React 官方推荐的 "latest ref" 模式)
  const fetcherRef = useRef(fetcher);
  // eslint-disable-next-line react-hooks/refs
  fetcherRef.current = fetcher;
  const onSuccessRef = useRef(onSuccess);
  // eslint-disable-next-line react-hooks/refs
  onSuccessRef.current = onSuccess;
  const onErrorRef = useRef(onError);
  // eslint-disable-next-line react-hooks/refs
  onErrorRef.current = onError;

  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const run = useCallback(async () => {
    if (!enabled) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStatus('loading');
    setError(undefined);
    try {
      const result = await fetcherRef.current();
      if (!mountedRef.current || ctrl.signal.aborted) return;
      setData(result);
      setStatus('success');
      if (cacheKey) {
        cache.set(cacheKey, { ts: Date.now(), data: result, status: 'success' });
        notify(cacheKey);
      }
      onSuccessRef.current?.(result);
    } catch (err) {
      if (!mountedRef.current || ctrl.signal.aborted) return;
      if (err instanceof ApiError && err.kind === 'aborted') return;
      const apiErr = err instanceof ApiError ? err : new ApiError({
        kind: 'unknown',
        status: 0,
        code: 0,
        message: err instanceof Error ? err.message : String(err),
        cause: err,
      });
      setError(apiErr);
      setStatus('error');
      if (cacheKey) {
        const prev = cache.get(cacheKey);
        if (prev) {
          cache.set(cacheKey, { ...prev, status: 'error', error: apiErr });
        }
      }
      onErrorRef.current?.(apiErr);
    }
  }, [enabled, cacheKey]);

  // 订阅同 key 变化, 让其他实例同步到最新数据
  useEffect(() => {
    if (!cacheKey) return;
    const cb = () => {
      const c = cache.get(cacheKey);
      if (c) {
        setData(c.data as T);
        setStatus(c.status);
        setAgeMs(Date.now() - c.ts);
        setError(c.error);
      }
    };
    let set = subscribers.get(cacheKey);
    if (!set) {
      set = new Set();
      subscribers.set(cacheKey, set);
    }
    set.add(cb);
    return () => {
      set?.delete(cb);
      if (set && set.size === 0) subscribers.delete(cacheKey);
    };
  }, [cacheKey]);

  // 主 effect: 首次 + 依赖变化
  useEffect(() => {
    mountedRef.current = true;
    if (!enabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: disabled 复位状态
      setStatus('idle');
      return;
    }
    if (cacheKey && useCache && cache.has(cacheKey) && status === 'success') {
      // 命中缓存, 不重发请求
      return;
    }
    run();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, useCache, ...deps]);

  // 周期性刷新 ageMs
  useEffect(() => {
    if (!cacheKey) return;
    const t = setInterval(() => {
      const c = cache.get(cacheKey);
      if (c) setAgeMs(Date.now() - c.ts);
    }, 5000);
    return () => clearInterval(t);
  }, [cacheKey]);

  const refetch = useCallback(async () => {
    await run();
  }, [run]);

  const invalidate = useCallback(() => {
    if (cacheKey) invalidateKey(cacheKey);
  }, [cacheKey]);

  return { data, error, status, ageMs, refetch, invalidate };
}

// ============ useApiMutation ============

export interface UseApiMutationResult<TVars, TData> {
  mutate: (vars: TVars) => Promise<TData | undefined>;
  data: TData | undefined;
  error: ApiError | undefined;
  status: QueryStatus;
  reset: () => void;
}

/** 重试配置: 仅对 ApiError.retryable === true (网络抖动/5xx/限流) 的错误生效 */
export interface RetryOptions {
  /** 总尝试次数 = 1 + retry.count, 默认 0 (不重试) */
  count?: number;
  /** 第一次退避基数 ms, 默认 500 */
  baseDelayMs?: number;
  /** 退避上限 ms, 默认 4000 */
  maxDelayMs?: number;
  /** 退避策略: 指数 (2^n) 或 线性 (n*base), 默认指数 */
  backoff?: 'exponential' | 'linear';
  /** 是否加 ±20% 抖动 (防雪崩), 默认 true */
  jitter?: boolean;
  /** 自定义可重试判定, 默认 err.retryable */
  shouldRetry?: (err: ApiError, attempt: number) => boolean;
  /** 每次重试前的回调, 可用于打日志/UI 提示 */
  onRetry?: (err: ApiError, attempt: number, delayMs: number) => void;
}

/** 公开工具: 计算某次重试的等待时间 (ms), 供测试与外部复用 */
export function calcRetryDelay(attempt: number, opts: Required<Pick<RetryOptions, 'baseDelayMs' | 'maxDelayMs' | 'backoff' | 'jitter'>>): number {
  // attempt 从 1 开始 (第 1 次重试)
  const raw = opts.backoff === 'linear' ? opts.baseDelayMs * attempt : opts.baseDelayMs * 2 ** (attempt - 1);
  const capped = Math.min(raw, opts.maxDelayMs);
  if (!opts.jitter) return capped;
  const delta = capped * 0.2;
  return Math.round(capped + (Math.random() * 2 - 1) * delta);
}

function normalizeRetry(retry: RetryOptions | number | undefined): Required<Omit<RetryOptions, 'shouldRetry' | 'onRetry'>> & Pick<RetryOptions, 'shouldRetry' | 'onRetry'> {
  const r: RetryOptions = typeof retry === 'number' ? { count: retry } : (retry ?? {});
  return {
    count: r.count ?? 0,
    baseDelayMs: r.baseDelayMs ?? 500,
    maxDelayMs: r.maxDelayMs ?? 4000,
    backoff: r.backoff ?? 'exponential',
    jitter: r.jitter ?? true,
    shouldRetry: r.shouldRetry,
    onRetry: r.onRetry,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useApiMutation<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
  options: {
    onSuccess?: (data: TData, vars: TVars) => void;
    onError?: (err: ApiError, vars: TVars) => void;
    invalidateKeys?: (string | ((data: TData, vars: TVars) => string))[];
    throwOnError?: boolean;
    /** P0-3: 失败重试 (默认不重试, 业务可显式打开) */
    retry?: RetryOptions | number;
  } = {},
): UseApiMutationResult<TVars, TData> {
  const [data, setData] = useState<TData | undefined>();
  const [error, setError] = useState<ApiError | undefined>();
  const [status, setStatus] = useState<QueryStatus>('idle');
  const fnRef = useRef(fn);
  // eslint-disable-next-line react-hooks/refs
  fnRef.current = fn;
  const optsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs
  optsRef.current = options;

  const mutate = useCallback(async (vars: TVars): Promise<TData | undefined> => {
    setStatus('loading');
    setError(undefined);

    const retryOpt = normalizeRetry(optsRef.current.retry);
    let attempt = 0;
    let lastErr: ApiError | undefined;

    while (true) {
      try {
        const result = await fnRef.current(vars);
        setData(result);
        setStatus('success');
        optsRef.current.onSuccess?.(result, vars);
        const keys = optsRef.current.invalidateKeys || [];
        keys.forEach((k) => {
          if (typeof k === 'string') invalidateKey(k);
          else if (typeof k === 'function') {
            invalidateKey(k(result, vars));
          }
        });
        return result;
      } catch (err) {
        const apiErr = err instanceof ApiError ? err : new ApiError({
          kind: 'unknown',
          status: 0,
          code: 0,
          message: err instanceof Error ? err.message : String(err),
          cause: err,
        });
        lastErr = apiErr;

        // 决定是否重试
        const canRetry = attempt < retryOpt.count;
        const ok = retryOpt.shouldRetry
          ? retryOpt.shouldRetry(apiErr, attempt + 1)
          : apiErr.retryable;
        if (!(canRetry && ok)) break;

        const wait = calcRetryDelay(attempt + 1, {
          baseDelayMs: retryOpt.baseDelayMs,
          maxDelayMs: retryOpt.maxDelayMs,
          backoff: retryOpt.backoff,
          jitter: retryOpt.jitter,
        });
        retryOpt.onRetry?.(apiErr, attempt + 1, wait);
        await delay(wait);
        attempt += 1;
      }
    }

    setError(lastErr!);
    setStatus('error');
    optsRef.current.onError?.(lastErr!, vars);
    if (optsRef.current.throwOnError) throw lastErr;
    return undefined;
  }, []);

  const reset = useCallback(() => {
    setData(undefined);
    setError(undefined);
    setStatus('idle');
  }, []);

  return { mutate, data, error, status, reset };
}
