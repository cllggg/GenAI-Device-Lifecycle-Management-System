/**
 * useOptimisticMutation 单元测试
 * 覆盖:
 *   - 成功: apply 后最终被 server truth 覆盖 (通过 invalidate)
 *   - 失败: 回滚
 *   - 缓存缺失时: 不做 optimistic, 直接走 mutate
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useOptimisticMutation } from './useOptimisticMutation';
import { setCached, getCached, invalidatePrefix } from './useApiQuery';

interface WO { id: string; status: 'pending' | 'in_progress'; title: string }
interface Page { items: WO[]; total: number }

const KEY = 'wo:list:test';

describe('useOptimisticMutation', () => {
  beforeEach(() => {
    invalidatePrefix('');
  });

  it('applies optimistic update, then invalidates on success', async () => {
    setCached<Page>(KEY, { items: [{ id: '1', status: 'pending', title: 'A' }], total: 1 });
    const mutateFn = vi.fn().mockResolvedValue({ ok: true });
    const apply = (cur: WO[]): WO[] => cur.map((w) => w.id === '1' ? { ...w, status: 'in_progress' as const } : w);

    const { result } = renderHook(() =>
      useOptimisticMutation<{ ok: true }, { id: string }, WO>({
        cacheKey: KEY,
        apply,
        mutateFn,
      }),
    );

    await act(async () => {
      await result.current.run({ id: '1' });
    });
    // mutate 后会 invalidateKey, 缓存应被清空
    expect(getCached(KEY)).toBeUndefined();
    expect(mutateFn).toHaveBeenCalled();
  });

  it('rolls back optimistic update on failure', async () => {
    setCached<Page>(KEY, { items: [{ id: '1', status: 'pending', title: 'A' }], total: 1 });
    const mutateFn = vi.fn().mockRejectedValue(new Error('网络错误'));
    const apply = (cur: WO[]): WO[] => cur.map((w) => w.id === '1' ? { ...w, status: 'in_progress' as const } : w);

    const { result } = renderHook(() =>
      useOptimisticMutation<Page<WO>, { id: string }, WO>({
        cacheKey: KEY,
        apply,
        mutateFn,
        invalidateOnSuccess: false,
      }),
    );

    await act(async () => {
      try { await result.current.run({ id: '1' }); } catch { /* 期望失败 */ }
    });
    // 失败后应回滚到原状态
    const after = getCached<Page>(KEY);
    expect(after?.items?.[0]?.status).toBe('pending');
  });

  it('works without prior cache (degrades to plain mutate)', async () => {
    const mutateFn = vi.fn().mockResolvedValue({ ok: true });
    const apply = (cur: WO[]) => cur;

    const { result } = renderHook(() =>
      useOptimisticMutation<{ ok: true }, { id: string }, WO>({
        cacheKey: 'no-cache-key',
        apply,
        mutateFn,
      }),
    );

    await act(async () => {
      await result.current.run({ id: '1' });
    });
    expect(mutateFn).toHaveBeenCalled();
  });
});
