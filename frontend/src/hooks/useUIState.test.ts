/**
 * Step 2.3: useUIState 单测
 */
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUIState } from './useUIState';

describe('useUIState', () => {
  it('初始全 false, 可设初始值', () => {
    const { result } = renderHook(() => useUIState(['a', 'b', 'c']));
    expect(result.current[0]).toEqual({ a: false, b: false, c: false });
    expect(result.current[1].isOpen('a')).toBe(false);
  });

  it('初始值生效', () => {
    const { result } = renderHook(() => useUIState(['a', 'b'], { a: true }));
    expect(result.current[1].isOpen('a')).toBe(true);
  });

  it('open/close/toggle', () => {
    const { result } = renderHook(() => useUIState(['a']));
    act(() => result.current[1].open('a'));
    expect(result.current[1].isOpen('a')).toBe(true);
    act(() => result.current[1].close('a'));
    expect(result.current[1].isOpen('a')).toBe(false);
    act(() => result.current[1].toggle('a'));
    expect(result.current[1].isOpen('a')).toBe(true);
  });

  it('closeAll 关闭所有', () => {
    const { result } = renderHook(() => useUIState(['a', 'b', 'c'], { a: true, b: true }));
    act(() => result.current[1].closeAll());
    expect(result.current[0]).toEqual({ a: false, b: false, c: false });
  });

  it('setMany 一次性设置多个', () => {
    const { result } = renderHook(() => useUIState(['a', 'b', 'c']));
    act(() => result.current[1].setMany({ a: true, b: true }));
    expect(result.current[0]).toEqual({ a: true, b: true, c: false });
  });

  it('action 引用稳定 (跨渲染)', () => {
    const { result, rerender } = renderHook(() => useUIState(['a']));
    const actions1 = result.current[1];
    rerender();
    const actions2 = result.current[1];
    expect(actions1.open).toBe(actions2.open);
    expect(actions1.closeAll).toBe(actions2.closeAll);
  });
});
