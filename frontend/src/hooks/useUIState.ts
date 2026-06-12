/**
 * Step 2.3: useUIState - 多个 modal/抽屉/drawer 布尔状态合并管理
 *
 * 设计:
 *  - 解决 "9 个 useState<boolean>" 的样板代码
 *  - 返回 (state, actions), state 是 Record<key, boolean>
 *  - actions: isOpen / open / close / toggle / closeAll
 *  - 用 useReducer + Set/Map 而非 useState 合并, 单次渲染只更新一个 key
 *
 * 用法:
 *   const ui = useUIState(['drawer', 'create', 'assign', 'submit']);
 *   ui.open('drawer');
 *   ui.isOpen('drawer'); // true
 *   ui.closeAll();
 */
import { useCallback, useReducer } from 'react';

export type UIState<S extends string> = Record<S, boolean>;

type Action<S extends string> =
  | { type: 'OPEN'; key: S }
  | { type: 'CLOSE'; key: S }
  | { type: 'TOGGLE'; key: S }
  | { type: 'CLOSE_ALL' }
  | { type: 'SET'; state: Partial<Record<S, boolean>> };

function reducer<S extends string>(state: UIState<S>, action: Action<S>): UIState<S> {
  switch (action.type) {
    case 'OPEN': return { ...state, [action.key]: true };
    case 'CLOSE': return { ...state, [action.key]: false };
    case 'TOGGLE': return { ...state, [action.key]: !state[action.key] };
    case 'CLOSE_ALL': {
      const next: UIState<S> = { ...state };
      (Object.keys(next) as S[]).forEach((k) => { next[k] = false; });
      return next;
    }
    case 'SET': return { ...state, ...action.state };
  }
}

export interface UIActions<S extends string> {
  isOpen: (key: S) => boolean;
  open: (key: S) => void;
  close: (key: S) => void;
  toggle: (key: S) => void;
  /** 关闭所有 (例如: 切换工单前先 close 掉旧 detail 相关的 modal) */
  closeAll: () => void;
  /** 一次性设置多个 key (例: open 抽屉 + 关闭其他) */
  setMany: (patch: Partial<Record<S, boolean>>) => void;
}

/**
 * @param keys 静态的 modal/drawer 名称列表 (类型推导用)
 * @param initial 初始值, 默认全 false
 */
export function useUIState<S extends string>(
  keys: readonly S[],
  initial?: Partial<Record<S, boolean>>,
): [UIState<S>, UIActions<S>] {
  const initState: UIState<S> = keys.reduce((acc, k) => {
    acc[k] = initial?.[k] ?? false;
    return acc;
  }, {} as UIState<S>);

  const [state, dispatch] = useReducer(reducer<S>, initState);

  const isOpen = useCallback((key: S) => state[key] ?? false, [state]);
  const open = useCallback((key: S) => dispatch({ type: 'OPEN', key }), []);
  const close = useCallback((key: S) => dispatch({ type: 'CLOSE', key }), []);
  const toggle = useCallback((key: S) => dispatch({ type: 'TOGGLE', key }), []);
  const closeAll = useCallback(() => dispatch({ type: 'CLOSE_ALL' }), []);
  const setMany = useCallback((patch: Partial<Record<S, boolean>>) => dispatch({ type: 'SET', state: patch }), []);

  return [state, { isOpen, open, close, toggle, closeAll, setMany }];
}
