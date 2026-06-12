/**
 * P7-3 通用 Hooks
 *  - useDebounce: 输入防抖
 *  - useDebouncedCallback: 回调防抖
 *  - useThrottledValue: 节流
 */
import { useEffect, useRef, useState, useCallback } from 'react';

export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function useDebouncedCallback<T extends (...args: unknown[]) => unknown>(fn: T, delay = 300): T {
  const fnRef = useRef(fn);
  // eslint-disable-next-line react-hooks/refs
  fnRef.current = fn; // 保持最新引用, 避免 useCallback 依赖 fn 导致频繁重建
  const timer = useRef<number | null>(null);
  const invoke = useCallback((...args: unknown[]) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => (fnRef.current as (...a: unknown[]) => unknown)(...args) as ReturnType<T>, delay);
  }, [delay]);
  return invoke as T;
}

export function useThrottledValue<T>(value: T, interval = 200): T {
  const [throttled, setThrottled] = useState(value);
  const lastUpdate = useRef(0);
  useEffect(() => {
    const now = Date.now();
    if (now - lastUpdate.current >= interval) {
      lastUpdate.current = now;
      setThrottled(value);
    } else {
      const t = setTimeout(() => {
        lastUpdate.current = Date.now();
        setThrottled(value);
      }, interval - (now - lastUpdate.current));
      return () => clearTimeout(t);
    }
  }, [value, interval]);
  return throttled;
}
