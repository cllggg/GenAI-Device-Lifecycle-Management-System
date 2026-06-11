/**
 * store/persistence 单测
 * 覆盖: pickLite / pickBulk 序列化正确性、loadPersisted 合并策略、persistLite/persistBulk 写入
 * Mock 策略: idb 模块整体 vi.mock 桩掉, localStorage 用 vi.spyOn
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// 必须先 mock, 再 import persistence
vi.mock('../utils/idb', () => ({
  idbGet: vi.fn(),
  idbSet: vi.fn(),
  idbRemove: vi.fn(),
  idbClear: vi.fn(),
  idbSetMany: vi.fn(),
  idb: { get: vi.fn(), set: vi.fn(), remove: vi.fn(), clear: vi.fn() },
}));

vi.mock('../service', () => ({
  authStore: { read: vi.fn(() => null) },
  __esModule: true,
}));

import { idbGet, idbSet, idbRemove } from '../utils/idb';
import { authStore } from '../service';
import {
  pickLite, pickBulk, loadPersisted, persistLite, persistBulk, clearPersisted,
  IDB_KEY, LS_KEY,
  type LiteState, type BulkState,
} from './persistence';
import type { State } from './reducer';
import type { AppSettings } from '../types';

const baseSettings = (over: Partial<AppSettings> = {}): AppSettings => ({
  language: 'zh-CN', theme: 'light', refreshRate: '5s',
  model: 'qwen', temperature: 0.2, topK: 5,
  apiBase: '', autoCreateWorkOrder: true, realtimeMultimodal: true,
  quietHours: [], notifyChannels: [],
  ...over,
});

const baseState = (over: Partial<State> = {}): State => ({
  devices: [], workOrders: [], parts: [], documents: [], qa: [], hierarchy: [],
  settings: baseSettings(), feedback: [], auth: null, alerts: [], lineStats: [], chatMessages: [],
  ...over,
});

const idbGetMock = vi.mocked(idbGet);
const idbSetMock = vi.mocked(idbSet);
const idbRemoveMock = vi.mocked(idbRemove);
const authReadMock = vi.mocked(authStore.read);

describe('store/persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    idbGetMock.mockReset();
    idbSetMock.mockReset();
    idbRemoveMock.mockReset();
    authReadMock.mockReset().mockReturnValue(null);
  });
  afterEach(() => vi.restoreAllMocks());

  describe('pickLite / pickBulk', () => {
    it('pickLite: 只保留 settings, 排除其余大对象和内存态', () => {
      const s = baseState({ settings: baseSettings({ language: 'en-US' }) });
      const lite: LiteState = pickLite(s);
      expect(lite).toEqual({ settings: baseSettings({ language: 'en-US' }) });
      expect(Object.keys(lite).sort()).toEqual(['settings']);
    });

    it('pickBulk: 保留 7 个业务字段, 排除 settings/alerts/lineStats/chatMessages/auth', () => {
      const s = baseState();
      const bulk: BulkState = pickBulk(s);
      expect(Object.keys(bulk).sort()).toEqual(
        ['devices', 'documents', 'feedback', 'hierarchy', 'parts', 'qa', 'workOrders'],
      );
      expect((bulk as unknown as { settings?: unknown }).settings).toBeUndefined();
      expect((bulk as unknown as { alerts?: unknown }).alerts).toBeUndefined();
    });

    it('pickLite / pickBulk 互相不重叠 (并集覆盖持久化字段全集)', () => {
      const s = baseState();
      const lite = pickLite(s);
      const bulk = pickBulk(s);
      const allKeys = new Set([...Object.keys(lite), ...Object.keys(bulk)]);
      expect(allKeys.size).toBe(Object.keys(lite).length + Object.keys(bulk).length); // 无交集
    });
  });

  describe('persistLite', () => {
    it('写入 localStorage: JSON 序列化, 键名 LS_KEY', () => {
      const setSpy = vi.spyOn(Storage.prototype, 'setItem');
      persistLite(baseState({ settings: baseSettings({ language: 'en-US' }) }));
      expect(setSpy).toHaveBeenCalledWith(LS_KEY, expect.stringContaining('"language":"en-US"'));
    });

    it('quota 超出时静默 (不抛)', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded'); });
      expect(() => persistLite(baseState())).not.toThrow();
    });

    it('localStorage 不可用 (隐私模式) 时静默', () => {
      const orig = (globalThis as { localStorage?: Storage }).localStorage;
      Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
      try {
        expect(() => persistLite(baseState())).not.toThrow();
      } finally {
        Object.defineProperty(globalThis, 'localStorage', { value: orig, configurable: true });
      }
    });
  });

  describe('persistBulk', () => {
    it('写入 IndexedDB: 调用 idbSet(IDB_KEY, ...)', async () => {
      idbSetMock.mockResolvedValueOnce(undefined);
      const s = baseState({ devices: [{ id: 'D-1' }] as State['devices'] });
      const ok = await persistBulk(s);
      expect(ok).toBe(true);
      expect(idbSetMock).toHaveBeenCalledWith(IDB_KEY, expect.objectContaining({
        devices: [{ id: 'D-1' }],
      }));
    });

    it('idbSet 失败 → 返回 false, 不抛', async () => {
      idbSetMock.mockRejectedValueOnce(new Error('IDB write fail'));
      const ok = await persistBulk(baseState());
      expect(ok).toBe(false);
    });
  });

  describe('loadPersisted', () => {
    it('三个来源都为空 → 退化为 initial (内存态字段保留)', async () => {
      idbGetMock.mockResolvedValueOnce(null);
      const initial = baseState({ alerts: [{ key: 'A1', time: 't', device: 'd', message: 'm', level: 'info' }] });
      const out = await loadPersisted(initial);
      expect(out.alerts).toEqual(initial.alerts);
      expect(out.lineStats).toEqual(initial.lineStats);
      expect(out.chatMessages).toEqual(initial.chatMessages);
    });

    it('localStorage 有 settings → 覆盖 initial.settings', async () => {
      idbGetMock.mockResolvedValueOnce(null);
      localStorage.setItem(LS_KEY, JSON.stringify({ settings: baseSettings({ language: 'ja-JP' }) }));
      const out = await loadPersisted(baseState());
      expect(out.settings.language).toBe('ja-JP');
    });

    it('IDB 有 bulk → 覆盖初始业务字段', async () => {
      const bulk = { devices: [{ id: 'D-99' }] };
      idbGetMock.mockResolvedValueOnce(bulk);
      const out = await loadPersisted(baseState());
      expect(out.devices).toEqual([{ id: 'D-99' }]);
    });

    it('authStore 命中且未过期 → auth = user', async () => {
      idbGetMock.mockResolvedValueOnce(null);
      authReadMock.mockReturnValueOnce({
        accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() + 60_000,
        user: { username: 'u', name: 'U', role: 'operator', loginTime: 1 },
      });
      const out = await loadPersisted(baseState());
      expect(out.auth?.username).toBe('u');
    });

    it('authStore 命中但已过期 → auth = null', async () => {
      idbGetMock.mockResolvedValueOnce(null);
      authReadMock.mockReturnValueOnce({
        accessToken: 'a', refreshToken: 'r', expiresAt: Date.now() - 1000,
        user: { username: 'u', name: 'U', role: 'operator', loginTime: 1 },
      });
      const out = await loadPersisted(baseState());
      expect(out.auth).toBeNull();
    });

    it('localStorage 损坏 → 静默回落 initial', async () => {
      idbGetMock.mockResolvedValueOnce(null);
      localStorage.setItem(LS_KEY, '{not valid json');
      const initial = baseState({ settings: baseSettings({ language: 'zh-CN' }) });
      const out = await loadPersisted(initial);
      expect(out.settings).toEqual(initial.settings);
    });

    it('IDB 读取抛错 → 静默回落 (settings 仍可生效)', async () => {
      idbGetMock.mockRejectedValueOnce(new Error('IDB read fail'));
      localStorage.setItem(LS_KEY, JSON.stringify({ settings: baseSettings({ language: 'ja-JP' }) }));
      const out = await loadPersisted(baseState());
      expect(out.settings.language).toBe('ja-JP');
    });
  });

  describe('clearPersisted', () => {
    it('清空 LS_KEY + 调用 idbRemove(IDB_KEY)', async () => {
      idbRemoveMock.mockResolvedValueOnce(undefined);
      localStorage.setItem(LS_KEY, JSON.stringify({ settings: baseSettings() }));
      await clearPersisted();
      expect(localStorage.getItem(LS_KEY)).toBeNull();
      expect(idbRemoveMock).toHaveBeenCalledWith(IDB_KEY);
    });

    it('idbRemove 失败 → 静默 (LS 已清空即可)', async () => {
      idbRemoveMock.mockRejectedValueOnce(new Error('IDB remove fail'));
      localStorage.setItem(LS_KEY, JSON.stringify({ settings: baseSettings() }));
      await expect(clearPersisted()).resolves.toBeUndefined();
      expect(localStorage.getItem(LS_KEY)).toBeNull();
    });
  });
});
