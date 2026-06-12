/**
 * usePagination: 分页状态 + 翻页动作的统一 hook
 *
 * 适用场景:
 *   - antd Table / List 的 server-side 分页
 *   - 与 useApiQuery (list) 配合, 把 page/pageSize 推入 query
 *
 * 与 useInfiniteQuery 的区别:
 *   - usePagination  → 经典 page/offset 模式, 适合 table + total
 *   - useInfiniteQuery → cursor/loadMore 模式, 适合瀑布流
 *
 * 用法:
 *   const { page, pageSize, setPage, setPageSize, query, total, setTotal } = usePagination({ defaultPageSize: 20 });
 *   const { data, status } = useApiQuery(() => workOrderApi.list(query), [...], { cacheKey: ... });
 *   useEffect(() => { if (data) setTotal(data.total); }, [data]);
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { ApiError } from '../service/errors';

export interface UsePaginationOptions {
  defaultPage?: number;
  defaultPageSize?: number;
  initialQuery?: Record<string, unknown>;
}

export interface UsePaginationResult<Q extends Record<string, unknown>> {
  page: number;
  pageSize: number;
  total: number;
  query: Q & { page: number; pageSize: number };
  setPage: (p: number) => void;
  setPageSize: (n: number) => void;
  setTotal: (n: number) => void;
  reset: () => void;
  /** 给 antd Table 的 onChange 用 */
  onTableChange: (p: number, ps: number) => void;
}

export function usePagination<Q extends Record<string, unknown> = Record<string, unknown>>(
  options: UsePaginationOptions = {},
): UsePaginationResult<Q> {
  const { defaultPage = 1, defaultPageSize = 20, initialQuery = {} } = options;
  const [page, setPage] = useState(defaultPage);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [total, setTotal] = useState(0);

  const query = useMemo(
    () => ({ ...initialQuery, page, pageSize } as Q & { page: number; pageSize: number }),
    [initialQuery, page, pageSize],
  );

  const onTableChange = useCallback((p: number, ps: number) => {
    setPage(p);
    setPageSize(ps);
  }, []);

  const reset = useCallback(() => {
    setPage(defaultPage);
    setPageSize(defaultPageSize);
    setTotal(0);
  }, [defaultPage, defaultPageSize]);

  return { page, pageSize, total, query, setPage, setPageSize, setTotal, reset, onTableChange };
}

// ============ useInfiniteQuery ============

/**
 * 游标式无限滚动 hook
 *
 * 行为:
 *   - loadMore() 触发 fetcher(currentCursor), 拿到新一页后 append
 *   - 重复 loadMore 直到 fetcher 返回 nextCursor = null
 *   - 重置时清空
 *
 * 兼容性:
 *   - 后端可用 page/cursor/skip 等任意分页方式, 只需把"取下一页"封装到 fetcher
 *   - 不会调用同一个 fetcher 两次 (loading 时 loadMore 是 no-op)
 */
export interface InfiniteState<T> {
  items: T[];
  loading: boolean;
  error: ApiError | undefined;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  reset: () => void;
}

export function useInfiniteQuery<T, C = string | null>(
  fetcher: (cursor: C) => Promise<{ items: T[]; nextCursor: C | null }>,
  deps: React.DependencyList = [],
): InfiniteState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | undefined>();
  const [hasMore, setHasMore] = useState(true);
  const cursorRef = useRef<C | null>(null);
  const inFlight = useRef(false);
  // 上次记录的 deps 序列化快照
  const depsRef = useRef<string>('');

  // 同步 deps: deps 变化时重置 (重置内部 ref 状态是 react-hook 自定义 hook 的合法模式)
  // 故意在 render 阶段触发同步 setState + ref 重置, 因为我们正在同步外部依赖到内部状态
  /* eslint-disable react-hooks/refs, react-hooks/set-state-in-effect */
  const currentKey = JSON.stringify(deps);
  if (depsRef.current !== currentKey) {
    depsRef.current = currentKey;
    if (items.length || error || !hasMore) {
      setItems([]);
      setError(undefined);
      setHasMore(true);
      cursorRef.current = null;
      inFlight.current = false;
    }
  }
  /* eslint-enable react-hooks/refs, react-hooks/set-state-in-effect */

  const loadMore = useCallback(async () => {
    if (inFlight.current || !hasMore) return;
    inFlight.current = true;
    setLoading(true);
    setError(undefined);
    try {
      const { items: newItems, nextCursor } = await fetcher(cursorRef.current as C);
      setItems((prev) => [...prev, ...newItems]);
      cursorRef.current = nextCursor;
      setHasMore(nextCursor !== null && newItems.length > 0);
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError({
        kind: 'unknown', status: 0, code: 0, message: err instanceof Error ? err.message : String(err), cause: err,
      });
      setError(apiErr);
    } finally {
      setLoading(false);
      inFlight.current = false;
    }
  }, [fetcher, hasMore]);

  const reset = useCallback(() => {
    setItems([]);
    setError(undefined);
    setHasMore(true);
    cursorRef.current = null;
    inFlight.current = false;
  }, []);

  return { items, loading, error, hasMore, loadMore, reset };
}
