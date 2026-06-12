/**
 * P6-5 键盘焦点工具
 *  - useFocusTrap: 模态框/抽屉打开时把焦点困在内部, 防止 Tab 跑飞
 *  - useEscapeToClose: Esc 键关闭 (Dialog 标准行为)
 *  - getFocusableElements: 容器内所有可聚焦元素
 */
import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
].join(',');

/** 容器内所有可聚焦元素 (按 DOM 顺序) */
export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((el) => {
    // 过滤不可见元素
    if (el.offsetParent === null && el.tagName !== 'BODY') return false;
    return true;
  });
}

/**
 * 焦点陷阱: 当容器激活时, Tab/Shift+Tab 只在容器内循环
 * @param active 是否启用陷阱
 * @param onEscape 收到 Esc 时的回调 (可选)
 */
export function useFocusTrap<T extends HTMLElement = HTMLDivElement>(
  active: boolean,
  onEscape?: () => void
) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (!active || !ref.current) return;

    const container = ref.current;
    // 进入时把焦点移到第一个可聚焦元素
    const focusables = getFocusableElements(container);
    if (focusables.length > 0) {
      // 优先 focus 第一个 (避免 dialog 内的关闭按钮意外触发)
      focusables[0].focus({ preventScroll: true });
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onEscape) {
        e.stopPropagation();
        onEscape();
        return;
      }
      if (e.key !== 'Tab') return;

      const current = getFocusableElements(container);
      if (current.length === 0) {
        e.preventDefault();
        return;
      }
      const first = current[0];
      const last = current[current.length - 1];
      const activeEl = document.activeElement as HTMLElement;

      if (e.shiftKey) {
        // Shift+Tab 从第一个 → 跳到最后一个
        if (activeEl === first || !container.contains(activeEl)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        // Tab 从最后一个 → 跳回第一个
        if (activeEl === last || !container.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);
    return () => {
      container.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, onEscape]);

  return ref;
}

/** 容器内 Esc 键回调 (不限制焦点, 适用于轻量场景) */
export function useEscapeToClose(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onEscape();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [active, onEscape]);
}
