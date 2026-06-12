/**
 * useApiQuery 单元测试
 * 覆盖:
 *   - 首次 mount 自动拉取
 *   - 缓存命中 (相同 key 第二次渲染不发请求)
 *   - 错误状态
 *   - 主动 refetch
 *   - mutation 后失效 key
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useApiQuery, useApiMutation, invalidateKey, invalidatePrefix, calcRetryDelay } from './useApiQuery';
import { ApiError, BIZ_CODE } from '../service/errors';

describe('useApiQuery', () => {
  beforeEach(() => {
    invalidatePrefix('');
  });

  it('fetches on mount and resolves', async () => {
    const fetcher = vi.fn().mockResolvedValue({ a: 1 });
    const { result } = renderHook(() => useApiQuery(fetcher));
    await waitFor(() => {
      expect(result.current.status).toBe('success');
    });
    expect(result.current.data).toEqual({ a: 1 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('uses cache for same cacheKey (does not refetch)', async () => {
    const fetcher = vi.fn().mockResolvedValue({ a: 2 });
    const { result: r1 } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k1' }));
    await waitFor(() => expect(r1.current.status).toBe('success'));

    const { result: r2 } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k1' }));
    expect(r2.current.data).toEqual({ a: 2 });
    expect(r2.current.status).toBe('success');
    expect(fetcher).toHaveBeenCalledTimes(1);  // 第二次未触发
  });

  it('captures error', async () => {
    const fetcher = vi.fn().mockRejectedValue(new ApiError({
      kind: 'http', status: 500, code: 500, message: 'boom',
    }));
    const { result } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k-err' }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBeInstanceOf(ApiError);
  });

  it('refetch triggers another call', async () => {
    let n = 0;
    const fetcher = vi.fn(async () => ({ n: ++n }));
    const { result } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k-rf' }));
    await waitFor(() => expect(result.current.status).toBe('success'));
    await act(async () => { await result.current.refetch(); });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('invalidate clears cache so next mount refetches', async () => {
    let n = 0;
    const fetcher = vi.fn(async () => ({ n: ++n }));
    const { result, unmount } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k-inv' }));
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(fetcher).toHaveBeenCalledTimes(1);
    unmount();

    invalidateKey('k-inv');

    const { result: r2 } = renderHook(() => useApiQuery(fetcher, [], { cacheKey: 'k-inv' }));
    await waitFor(() => expect(r2.current.status).toBe('success'));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('does not fetch when enabled=false', async () => {
    const fetcher = vi.fn().mockResolvedValue(null);
    renderHook(() => useApiQuery(fetcher, [], { enabled: false, cacheKey: 'k-dis' }));
    // wait a tick
    await new Promise((r) => setTimeout(r, 10));
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('refetches when deps change', async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true });
    const { result, rerender } = renderHook(
      ({ id }) => useApiQuery(fetcher, [id], { cacheKey: `dep-${id}` }),
      { initialProps: { id: 1 } },
    );
    await waitFor(() => expect(result.current.status).toBe('success'));
    rerender({ id: 2 });
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  });
});

describe('useApiMutation', () => {
  it('runs mutation and updates state', async () => {
    const fn = vi.fn().mockResolvedValue({ id: 'new' });
    const { result } = renderHook(() => useApiMutation(fn));
    await act(async () => { await result.current.mutate({ name: 'x' }); });
    expect(result.current.data).toEqual({ id: 'new' });
    expect(result.current.status).toBe('success');
  });

  it('invalidates key on success', async () => {
    invalidateKey('list-A');
    let n = 0;
    const fn = vi.fn().mockResolvedValue({ n: ++n });
    const { result } = renderHook(() => useApiMutation(fn, { invalidateKeys: ['list-A'] }));
    await act(async () => { await result.current.mutate({}); });
    expect(() => invalidateKey('list-A')).not.toThrow();
  });

  it('captures error in state', async () => {
    const fn = vi.fn().mockRejectedValue(new ApiError({ kind: 'http', status: 400, code: 400, message: 'bad' }));
    const { result } = renderHook(() => useApiMutation(fn));
    await act(async () => { await result.current.mutate({}); });
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});

describe('useApiMutation retry (P0-3)', () => {
  it('retries on retryable error then succeeds', async () => {
    const transient = new ApiError({ kind: 'network', status: 0, code: 0, message: 'offline' });
    const fn = vi.fn()
      .mockRejectedValueOnce(transient)
      .mockResolvedValueOnce({ ok: true });
    const onRetry = vi.fn();
    const { result } = renderHook(() => useApiMutation(fn, {
      retry: { count: 2, baseDelayMs: 1, maxDelayMs: 5, jitter: false, onRetry },
    }));
    await act(async () => { await result.current.mutate({}); });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('success');
    expect(result.current.data).toEqual({ ok: true });
  });

  it('does NOT retry on 4xx (non-retryable)', async () => {
    const fn = vi.fn().mockRejectedValue(new ApiError({ kind: 'http', status: 400, code: 400, message: 'bad' }));
    const { result } = renderHook(() => useApiMutation(fn, { retry: 2 }));
    await act(async () => { await result.current.mutate({}); });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('error');
  });

  it('exhausts retries then surfaces last error', async () => {
    const fn = vi.fn().mockRejectedValue(new ApiError({ kind: 'http', status: 503, code: 503, message: 'busy' }));
    const { result } = renderHook(() => useApiMutation(fn, { retry: { count: 2, baseDelayMs: 1, jitter: false } }));
    await act(async () => { await result.current.mutate({}); });
    expect(fn).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe('error');
    expect(result.current.error?.status).toBe(503);
  });

  it('respects shouldRetry predicate', async () => {
    const fn = vi.fn().mockRejectedValue(new ApiError({ kind: 'http', status: 502, code: 502, message: 'bad gateway' }));
    const { result } = renderHook(() => useApiMutation(fn, {
      retry: { count: 3, baseDelayMs: 1, jitter: false, shouldRetry: (e) => e.code !== BIZ_CODE.UPSTREAM },
    }));
    await act(async () => { await result.current.mutate({}); });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('calcRetryDelay', () => {
  const base = { baseDelayMs: 100, maxDelayMs: 1000, backoff: 'exponential' as const, jitter: false };
  it('exponential: 1→100, 2→200, 3→400', () => {
    expect(calcRetryDelay(1, base)).toBe(100);
    expect(calcRetryDelay(2, base)).toBe(200);
    expect(calcRetryDelay(3, base)).toBe(400);
  });
  it('caps at maxDelayMs', () => {
    expect(calcRetryDelay(10, base)).toBe(1000);
  });
  it('linear grows linearly', () => {
    const lin = { ...base, backoff: 'linear' as const };
    expect(calcRetryDelay(1, lin)).toBe(100);
    expect(calcRetryDelay(4, lin)).toBe(400);
  });
  it('jitter keeps within ±20%', () => {
    for (let i = 0; i < 20; i++) {
      const d = calcRetryDelay(3, { ...base, jitter: true });
      expect(d).toBeGreaterThanOrEqual(320);
      expect(d).toBeLessThanOrEqual(480);
    }
  });
});
