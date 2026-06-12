/**
 * usePagination / useInfiniteQuery 单元测试
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { usePagination, useInfiniteQuery } from './usePagination';
import { ApiError } from '../service/errors';

describe('usePagination', () => {
  it('默认 page=1, pageSize=20', () => {
    const { result } = renderHook(() => usePagination());
    expect(result.current.page).toBe(1);
    expect(result.current.pageSize).toBe(20);
    expect(result.current.query).toEqual({ page: 1, pageSize: 20 });
  });

  it('可设置自定义初始值', () => {
    const { result } = renderHook(() => usePagination({ defaultPage: 3, defaultPageSize: 50 }));
    expect(result.current.query).toEqual({ page: 3, pageSize: 50 });
  });

  it('合并 initialQuery', () => {
    const { result } = renderHook(() => usePagination<{ status: string }>({ initialQuery: { status: 'open' } }));
    expect(result.current.query).toEqual({ status: 'open', page: 1, pageSize: 20 });
  });

  it('setPage 触发 query 引用变化', () => {
    const { result } = renderHook(() => usePagination());
    const before = result.current.query;
    act(() => result.current.setPage(2));
    expect(result.current.query.page).toBe(2);
    expect(result.current.query).not.toBe(before);
  });

  it('onTableChange 一次更新 page+pageSize', () => {
    const { result } = renderHook(() => usePagination());
    act(() => result.current.onTableChange(5, 50));
    expect(result.current.page).toBe(5);
    expect(result.current.pageSize).toBe(50);
  });

  it('reset 回到默认', () => {
    const { result } = renderHook(() => usePagination({ defaultPage: 1, defaultPageSize: 20 }));
    act(() => { result.current.setPage(9); result.current.setPageSize(100); result.current.setTotal(500); });
    act(() => result.current.reset());
    expect(result.current.page).toBe(1);
    expect(result.current.pageSize).toBe(20);
    expect(result.current.total).toBe(0);
  });
});

describe('useInfiniteQuery', () => {
  it('loadMore 翻页累积 items', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ items: [1, 2], nextCursor: 'p2' })
      .mockResolvedValueOnce({ items: [3, 4], nextCursor: 'p3' })
      .mockResolvedValueOnce({ items: [5], nextCursor: null });

    const { result } = renderHook(() => useInfiniteQuery<number, string | null>(fetcher));
    await act(async () => { await result.current.loadMore(); });
    expect(result.current.items).toEqual([1, 2]);
    expect(result.current.hasMore).toBe(true);

    await act(async () => { await result.current.loadMore(); });
    expect(result.current.items).toEqual([1, 2, 3, 4]);

    await act(async () => { await result.current.loadMore(); });
    expect(result.current.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.current.hasMore).toBe(false);
  });

  it('hasMore=false 后 loadMore 是 no-op', async () => {
    const fetcher = vi.fn().mockResolvedValue({ items: [], nextCursor: null });
    const { result } = renderHook(() => useInfiniteQuery<number>(fetcher));
    await act(async () => { await result.current.loadMore(); });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current.hasMore).toBe(false);
    await act(async () => { await result.current.loadMore(); });
    expect(fetcher).toHaveBeenCalledTimes(1); // 第二次没触发
  });

  it('重置时清空 items', async () => {
    const fetcher = vi.fn().mockResolvedValue({ items: [1], nextCursor: null });
    const { result } = renderHook(() => useInfiniteQuery<number>(fetcher));
    await act(async () => { await result.current.loadMore(); });
    expect(result.current.items).toEqual([1]);
    act(() => result.current.reset());
    expect(result.current.items).toEqual([]);
    expect(result.current.hasMore).toBe(true);
  });

  it('并发 loadMore 不会重复触发 (inFlight 锁)', async () => {
    let resolve: (v: { items: number[]; nextCursor: string | null }) => void;
    const fetcher = vi.fn(() => new Promise<{ items: number[]; nextCursor: string | null }>((r) => { resolve = r; }));
    const { result } = renderHook(() => useInfiniteQuery<number, string | null>(fetcher));
    act(() => {
      result.current.loadMore();
      result.current.loadMore();
      result.current.loadMore();
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    await act(async () => { resolve!({ items: [1], nextCursor: null }); });
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('fetcher 抛错 → 错误状态可读', async () => {
    const fetcher = vi.fn().mockRejectedValue(new ApiError({ kind: 'http', status: 500, code: 500, message: 'oops' }));
    const { result } = renderHook(() => useInfiniteQuery<number>(fetcher));
    await act(async () => { await result.current.loadMore(); });
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error?.message).toBe('oops');
  });

  it('deps 变化触发 reset', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce({ items: [1], nextCursor: 'p2' });
    const { result, rerender } = renderHook(
      ({ id }: { id: number }) => useInfiniteQuery<number, string | null>(fetcher, [id]),
      { initialProps: { id: 1 } },
    );
    await act(async () => { await result.current.loadMore(); });
    expect(result.current.items).toEqual([1]);
    rerender({ id: 2 });
    expect(result.current.items).toEqual([]);
  });
});
