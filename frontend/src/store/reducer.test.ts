/**
 * store/reducer 单测
 *
 * 覆盖全部 8 个 action type + default 兜底分支
 */
import { describe, it, expect } from 'vitest';
import { reducer, type State } from './reducer';
import type { AlertItem, FeedbackEntry, AppSettings, AuthUser } from '../types';
import { SEED_CHAT_MESSAGES } from '../mocks';

const baseSettings = (): AppSettings => ({
  language: 'zh-CN', theme: 'light', refreshRate: '5s',
  model: 'qwen-72b-chat', temperature: 0.2, topK: 5,
  apiBase: '', autoCreateWorkOrder: true, realtimeMultimodal: true,
  quietHours: [], notifyChannels: [],
});

const baseState = (over: Partial<State> = {}): State => ({
  devices: [], workOrders: [], parts: [], documents: [], qa: [], hierarchy: [],
  settings: baseSettings(),
  feedback: [], auth: null,
  alerts: [], lineStats: [], chatMessages: [],
  ...over,
});

describe('store/reducer', () => {
  it('HYDRATE: 整体覆盖, 未提供的字段会丢失 (调用方需在 payload 中显式带 lineStats 等内存态)', () => {
    const s0 = baseState({ lineStats: [{ line: 'A车间', avgHealth: 90, total: 10, warnings: 0 }] });
    // 显式构造 payload 包含 lineStats, 模拟 StoreProvider loadPersisted 行为
    const payload = baseState({ lineStats: s0.lineStats });
    const out = reducer(s0, { type: 'HYDRATE', payload });
    expect(out.lineStats).toEqual(s0.lineStats);
  });

  it('SET: 浅合并, 可一次更新多个持久化字段', () => {
    const s0 = baseState();
    const auth: AuthUser = { username: 'u1', name: 'U', role: 'operator', loginTime: 1 };
    const out = reducer(s0, { type: 'SET', payload: { auth } });
    expect(out.auth?.name).toBe('U');
  });

  it('SET_ALERTS: 直接替换告警列表', () => {
    const s0 = baseState({ alerts: [{ key: 'A1', time: '10:00', device: 'D', message: 'm', level: 'info' }] });
    const next: AlertItem[] = [
      { key: 'A2', time: '10:01', device: 'D', message: 'm2', level: 'warning' },
      { key: 'A3', time: '10:02', device: 'D', message: 'm3', level: 'critical' },
    ];
    const out = reducer(s0, { type: 'SET_ALERTS', payload: next });
    expect(out.alerts.length).toBe(2);
  });

  it('ADD_ALERT: 新告警加到队首, 超过 50 条时截断', () => {
    const oldAlerts: AlertItem[] = Array.from({ length: 50 }, (_, i) => ({
      key: `OLD-${i}`, time: '10:00', device: 'D', message: 'm', level: 'info',
    }));
    const s0 = baseState({ alerts: oldAlerts });
    const out = reducer(s0, { type: 'ADD_ALERT', payload: { key: 'NEW', time: '11:00', device: 'D', message: 'm', level: 'info' } });
    expect(out.alerts.length).toBe(50);
    expect(out.alerts[0].key).toBe('NEW');
    expect(out.alerts[49].key).toBe('OLD-48'); // 最早的被裁掉
  });

  it('PUSH_CHAT: 追加到聊天列表末尾', () => {
    const s0 = baseState({ chatMessages: [{ id: 'C1', role: 'user', content: 'hi', timestamp: 1 }] });
    const out = reducer(s0, { type: 'PUSH_CHAT', payload: { id: 'C2', role: 'assistant', content: 'hello', timestamp: 2 } });
    expect(out.chatMessages.map(m => m.id)).toEqual(['C1', 'C2']);
  });

  it('UPDATE_CHAT: 按 id 合并 patch, 不存在时不变', () => {
    const s0 = baseState({ chatMessages: [{ id: 'C1', role: 'user', content: 'old', timestamp: 1 }] });
    const updated = reducer(s0, { type: 'UPDATE_CHAT', payload: { id: 'C1', patch: { content: 'new' } } });
    expect(updated.chatMessages[0].content).toBe('new');

    const noop = reducer(s0, { type: 'UPDATE_CHAT', payload: { id: 'C-X', patch: { content: 'x' } } });
    expect(noop.chatMessages[0]).toEqual(s0.chatMessages[0]);
  });

  it('CLEAR_CHAT: 重置为 SEED_CHAT_MESSAGES', () => {
    const s0 = baseState({ chatMessages: [{ id: 'USER', role: 'user', content: 'x', timestamp: 1 }] });
    const out = reducer(s0, { type: 'CLEAR_CHAT' });
    expect(out.chatMessages).toEqual(SEED_CHAT_MESSAGES);
  });

  it('ADD_FEEDBACK: 插入到队首 (新的在前)', () => {
    const s0 = baseState({ feedback: [{ messageId: 'M1', text: 'old', timestamp: 1 }] });
    const out = reducer(s0, { type: 'ADD_FEEDBACK', payload: { messageId: 'M2', text: 'new', timestamp: 2 } as FeedbackEntry });
    expect(out.feedback.map(f => f.messageId)).toEqual(['M2', 'M1']);
  });

  it('default: 未知 action 返回原 state (保持引用稳定)', () => {
    const s0 = baseState();
    // @ts-expect-error -- 故意传未知 type
    const out = reducer(s0, { type: 'UNKNOWN' });
    expect(out).toBe(s0);
  });
});
