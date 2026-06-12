/**
 * authStore 单元测试
 * 验证:
 * - read/write/clear 闭环
 * - 过期判断
 * - 多 tab 同步 (storage 事件)
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { authStore, type StoredAuth } from './authStore';

function fakeAuth(overrides: Partial<StoredAuth> = {}): StoredAuth {
  return {
    accessToken: 'access-1',
    refreshToken: 'refresh-1',
    expiresAt: Date.now() + 60_000,
    user: { username: 'admin', name: '管理员', role: 'admin', loginTime: Date.now() },
    ...overrides,
  };
}

describe('authStore', () => {
  beforeEach(() => {
    authStore.clear();
  });

  it('read returns null when empty', () => {
    expect(authStore.read()).toBeNull();
  });

  it('write + read returns the same object', () => {
    const a = fakeAuth();
    authStore.write(a);
    const r = authStore.read();
    expect(r).toMatchObject({ accessToken: 'access-1', refreshToken: 'refresh-1' });
  });

  it('clear removes the auth', () => {
    authStore.write(fakeAuth());
    authStore.clear();
    expect(authStore.read()).toBeNull();
  });

  it('isLoggedIn true when token not expired', () => {
    authStore.write(fakeAuth());
    expect(authStore.isLoggedIn()).toBe(true);
  });

  it('isLoggedIn false when token expired', () => {
    authStore.write(fakeAuth({ expiresAt: Date.now() - 1000 }));
    expect(authStore.isLoggedIn()).toBe(false);
  });

  it('isAccessExpiringSoon handles boundary', () => {
    authStore.write(fakeAuth({ expiresAt: Date.now() + 30_000 }));
    expect(authStore.isAccessExpiringSoon(60)).toBe(true);
    expect(authStore.isAccessExpiringSoon(10)).toBe(false);
  });

  it('read returns null on parse error', () => {
    localStorage.setItem('genai-elm:auth', 'NOT_JSON');
    expect(authStore.read()).toBeNull();
  });

  it('read returns null on incomplete auth', () => {
    localStorage.setItem('genai-elm:auth', JSON.stringify({ accessToken: 'x' }));
    expect(authStore.read()).toBeNull();
  });

  it('storage event triggers reload when other tab logs out', () => {
    // mock location.pathname
    Object.defineProperty(window, 'location', {
      value: { ...window.location, pathname: '/dashboard', href: 'http://localhost/dashboard' },
      writable: true,
    });
    // 由于 storage 监听在模块加载时已注册, 直接派发事件
    const ev = new StorageEvent('storage', { key: 'genai-elm:auth', newValue: null });
    const assignMock = vi.fn();
    Object.defineProperty(window.location, 'href', {
      get: () => 'http://localhost/dashboard',
      set: assignMock,
      configurable: true,
    });
    window.dispatchEvent(ev);
    expect(assignMock).toHaveBeenCalledWith('/login');
  });
});
