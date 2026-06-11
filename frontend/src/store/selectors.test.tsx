/**
 * useStoreSelector 单测
 *
 * 验证: 选中切片引用未变 → 不触发组件 re-render; 引用变了 → 重新计算
 */
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { useStoreSelector } from './selectors';
import { StoreContext } from './context';
import type { StoreApi, State } from './index';

const makeApi = (state: State, overrides: Partial<StoreApi> = {}): StoreApi => ({
  state,
  hydrated: true,
  login: vi.fn(),
  logout: vi.fn(),
  updateDevice: vi.fn(),
  addWorkOrder: vi.fn(),
  updateWorkOrder: vi.fn(),
  assignWorkOrder: vi.fn(),
  startWorkOrder: vi.fn(),
  submitVerifyWorkOrder: vi.fn(),
  verifyWorkOrder: vi.fn(),
  rejectVerifyWorkOrder: vi.fn(),
  cancelWorkOrder: vi.fn(),
  createWorkOrderFromAlert: vi.fn(),
  linkKbToWorkOrder: vi.fn(),
  unlinkKbFromWorkOrder: vi.fn(),
  reservePartForWorkOrder: vi.fn(),
  unreservePartForWorkOrder: vi.fn(),
  appendWorkOrderActivity: vi.fn(),
  setWorkOrderProgress: vi.fn(),
  setPartPurchase: vi.fn(),
  upsertPurchaseOrder: vi.fn(),
  advancePurchaseStage: vi.fn(),
  addNode: vi.fn(),
  updateNode: vi.fn(),
  deleteNode: vi.fn(),
  moveNode: vi.fn(),
  addDocument: vi.fn(),
  updateDocument: vi.fn(),
  deleteDocument: vi.fn(),
  addQA: vi.fn(),
  updateQA: vi.fn(),
  approveQA: vi.fn(),
  pushAlert: vi.fn(),
  pushChat: vi.fn(),
  updateChat: vi.fn(),
  setChatFeedback: vi.fn(),
  clearChat: vi.fn(),
  setDevices: vi.fn(),
  updateSettings: vi.fn(),
  addFeedback: vi.fn(),
  ...overrides,
});

const wrap = (api: StoreApi) => ({ children }: { children: React.ReactNode }) =>
  React.createElement(StoreContext.Provider, { value: api }, children);

const baseState = (over: Partial<State> = {}): State => ({
  devices: [], workOrders: [], parts: [], documents: [], qa: [], hierarchy: [],
  settings: { language: 'zh-CN', theme: 'light', refreshRate: '5s', model: 'm', temperature: 0, topK: 1, apiBase: '', autoCreateWorkOrder: true, realtimeMultimodal: true, quietHours: [], notifyChannels: [] },
  feedback: [], auth: null, alerts: [], lineStats: [], chatMessages: [],
  ...over,
});

describe('useStoreSelector', () => {
  it('首次返回 selector 当前值', () => {
    const api = makeApi(baseState({ workOrders: [{ id: 'WO-1' }] as State['workOrders'] }));
    const { result } = renderHook(() => useStoreSelector(s => s.state.workOrders), { wrapper: wrap(api) });
    expect(result.current.length).toBe(1);
  });

  it('state 引用不变 → selector 不重算, 引用保持稳定', () => {
    const api = makeApi(baseState({ workOrders: [{ id: 'WO-1' }] as State['workOrders'] }));
    const selector = vi.fn((s: StoreApi) => s.state.workOrders);
    const { result, rerender } = renderHook(() => useStoreSelector(selector), { wrapper: wrap(api) });
    const first = result.current;
    expect(selector).toHaveBeenCalledTimes(1);

    // 用同一个 api 触发重新渲染 (Context 值没变)
    rerender();
    expect(result.current).toBe(first); // 引用稳定
    // 第二次 rerender 不应该再调用 selector (因为 state 没变, useEffect 不会触发)
    expect(selector).toHaveBeenCalledTimes(1);
  });

  it('state 引用变化, 但 selected 引用稳定 → 返回旧引用 (不触发组件 re-render)', () => {
    const initial = baseState({ workOrders: [{ id: 'WO-1' }] as State['workOrders'] });
    const api = makeApi(initial);
    const { result, rerender } = renderHook(() => useStoreSelector(s => s.state.workOrders), { wrapper: wrap(api) });
    const first = result.current;

    // 模拟 dispatch: 新 state 但 workOrders 引用没变
    const sameWO = initial.workOrders;
    const newState: State = { ...initial, alerts: [{ key: 'A1', time: '1', device: 'D', message: 'm', level: 'info' }] };
    api.state = newState; // 注意: react-render 不会重读 ctx, 我们用 rerender 强制
    void sameWO;
    rerender();
    // 同样引用, 不需要新值
    expect(result.current).toBe(first);
  });

  it('state 引用变化, selected 引用也变化 → 返回新值', () => {
    const initial = baseState({ workOrders: [] });
    const api = makeApi(initial);
    const { result, rerender } = renderHook(() => useStoreSelector(s => s.state.workOrders.length), { wrapper: wrap(api) });
    expect(result.current).toBe(0);

    api.state = baseState({ workOrders: [{ id: 'WO-1' }] as State['workOrders'] });
    rerender();
    expect(result.current).toBe(1);
  });

  it('自定义 isEqual: 对象内容相同时不更新', () => {
    const obj1 = { x: 1 };
    const initial = baseState();
    const api = makeApi(initial);
    const { result, rerender } = renderHook(
      () => useStoreSelector(
        s => ({ count: s.state.workOrders.length }),
        (a, b) => a.count === b.count,
      ),
      { wrapper: wrap(api) },
    );
    const first = result.current;
    void obj1;

    // count 仍是 0, 引用是新对象但内容相同 → 应返回旧引用
    api.state = baseState();
    rerender();
    expect(result.current).toBe(first);

    // count 变成 1 → 应更新
    api.state = baseState({ workOrders: [{ id: 'WO-1' }] as State['workOrders'] });
    rerender();
    expect(result.current.count).toBe(1);
  });

  it('act 包裹的同步 setState 能正确触发更新', () => {
    const initial = baseState();
    const api = makeApi(initial);
    const { result, rerender } = renderHook(() => useStoreSelector(s => s.state.workOrders.length), { wrapper: wrap(api) });
    expect(result.current).toBe(0);
    act(() => {
      api.state = baseState({ workOrders: [{ id: 'WO-1' }, { id: 'WO-2' }] as State['workOrders'] });
      rerender(); // 模拟 Provider 重新生成 api 引用后消费者重渲染
    });
    expect(result.current).toBe(2);
  });
});
