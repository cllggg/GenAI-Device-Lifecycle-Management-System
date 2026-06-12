/**
 * P10-1: hooks/useDebounce 单元测试
 *  - useDebounce 行为
 *  - useDebouncedCallback 防抖
 *  - useThrottledValue 节流
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useDebounce, useDebouncedCallback, useThrottledValue } from './useDebounce';

describe('useDebounce', () => {
  it('应延迟指定时间后更新值', async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: 'a' } });
    rerender({ v: 'b' });
    rerender({ v: 'c' });
    expect(result.current).toBe('a');
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe('c');
    vi.useRealTimers();
  });
});

describe('useDebouncedCallback', () => {
  it('连续调用应只触发最后一次', async () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(fn, 200));
    result.current('a');
    result.current('b');
    result.current('c');
    expect(fn).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('c');
    vi.useRealTimers();
  });
});

describe('useThrottledValue', () => {
  it('高频更新应被节流到指定间隔', async () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useThrottledValue(v, 100), { initialProps: { v: 0 } });
    rerender({ v: 1 });
    expect(result.current).toBe(0);
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(result.current).toBe(1);
    vi.useRealTimers();
  });
});
