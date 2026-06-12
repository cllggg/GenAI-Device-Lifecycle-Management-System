/**
 * useOptimisticMutation: 在 useApiQuery 缓存上做乐观更新
 *
 * 行为:
 *   1. 立即应用 optimistic update (更新缓存 + 通知订阅者)
 *   2. 调用 mutate
 *   3. 成功: invalidate key 让服务器真相覆盖
 *   4. 失败: 回滚到原状态 + 抛出错误
 */
import { useCallback, useRef } from 'react';
import { useApiMutation, invalidateKey, getCached, setCached, type QueryStatus } from './useApiQuery';
import { ApiError } from '../service/errors';

export interface OptimisticOptions<TData, TVars, TItem> {
  /** 唯一 cache key, 与 useApiQuery 一致 */
  cacheKey: string;
  /** 拿到当前列表, 返回更新后列表 */
  apply: (current: TItem[], vars: TVars) => TItem[];
  /** mutate 主体, 失败时回滚到 apply 之前的状态 */
  mutateFn: (vars: TVars) => Promise<TData>;
  /** 成功后是否 invalidate (默认 true) */
  invalidateOnSuccess?: boolean;
}

export interface OptimisticResult<TVars, TData> {
  run: (vars: TVars) => Promise<TData | undefined>;
  status: QueryStatus;
  error: ApiError | undefined;
  /** 当前乐观数据 (可能领先服务器) */
  data: TData | undefined;
}

/**
 * 用法:
 *   const { data, refetch } = useApiQuery(...)
 *   const optim = useOptimisticMutation<Page<WorkOrder>, TVars, WorkOrder>({...})
 *   optim.run({ ... })
 *
 * 也可以单独使用, 不依赖 useApiQuery 也能工作
 *
 * TData 必须含 items: TItem[] 字段 (适用 Page<T> / List<T> 等分页结果)
 */
export function useOptimisticMutation<
  TData extends { items: TItem[] },
  TVars,
  TItem = unknown,
>(
  options: OptimisticOptions<TData, TVars, TItem>,
): OptimisticResult<TVars, TData> {
  const snapshotRef = useRef<TItem[] | null>(null);
  const optsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs
  optsRef.current = options; // 保持最新 opts, 避免 run 重建

  const mutation = useApiMutation<TVars, TData>(
    options.mutateFn,
    {
      invalidateKeys: options.invalidateOnSuccess !== false ? [options.cacheKey] : [],
      throwOnError: true,
    },
  );

  const run = useCallback(async (vars: TVars) => {
    // 1. 快照当前
    const cached = getCached<TData>(optsRef.current.cacheKey);
    if (cached) {
      snapshotRef.current = cached.items.slice();
      // 2. 应用 optimistic
      const next = optsRef.current.apply(cached.items, vars);
      const updated: TData = { ...cached, items: next };
      invalidateKey(optsRef.current.cacheKey); // 先失效
      setCached(optsRef.current.cacheKey, updated);
    }
    try {
      return await mutation.mutate(vars);
    } catch (err) {
      // 回滚
      if (snapshotRef.current !== null) {
        const cached2 = getCached<TData>(optsRef.current.cacheKey);
        if (cached2) {
          const rolled: TData = { ...cached2, items: snapshotRef.current };
          setCached(optsRef.current.cacheKey, rolled);
        }
      }
      throw err;
    }
  }, [mutation]);

  return {
    run,
    status: mutation.status,
    error: mutation.error,
    // eslint-disable-next-line react-hooks/refs -- 读取最新 cacheKey 以返回最新缓存值
    data: getCached<TData>(optsRef.current.cacheKey),
  };
}
