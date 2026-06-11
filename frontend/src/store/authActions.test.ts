/**
 * store/authActions 单测
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';

// mock authApi + authStore (避免 Vitest 真的碰 localStorage / 网络)
vi.mock('../service', () => {
  type Stored = { accessToken: string; refreshToken: string; expiresAt: number; user: { username: string; name: string; role: string; loginTime: number } } | null;
  const authStore: { _data: Stored; write: (x: Stored) => void; clear: () => void; read: () => Stored } = {
    _data: null,
    write(x) { authStore._data = x; },
    clear() { authStore._data = null; },
    read() { return authStore._data; },
  };
  return {
    authApi: {
      login: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
    },
    authStore,
    mockLoginResponse: vi.fn(),
  };
});

// mock env, 默认走 mock 模式, 避免真实网络
vi.mock('../config/env', () => ({
  RUNTIME_CONFIG: { useMock: true, apiBase: 'http://test' },
}));

import { performLogin, performLogout, validateLoginInput } from './authActions';
import { authApi, authStore, mockLoginResponse } from '../service';

describe('authActions.validateLoginInput', () => {
  it('空用户名/短密码都拒绝', () => {
    expect(validateLoginInput({ username: '', password: '1234' })).toBe(false);
    expect(validateLoginInput({ username: '  ', password: '1234' })).toBe(false);
    expect(validateLoginInput({ username: 'u1', password: '123' })).toBe(false);
  });
  it('合法输入通过', () => {
    expect(validateLoginInput({ username: 'u1', password: '1234' })).toBe(true);
  });
});

describe('authActions.performLogin', () => {
  beforeEach(() => {
    (mockLoginResponse as unknown as ReturnType<typeof vi.fn>).mockReset();
    (authApi.login as unknown as ReturnType<typeof vi.fn>).mockReset();
    authStore.clear();
  });

  it('invalid_input: 用户名为空, 不调 mock/authApi', async () => {
    const r = await performLogin({ username: '   ', password: '1234' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('invalid_input');
    expect(mockLoginResponse).not.toHaveBeenCalled();
  });

  it('mock 模式: mockLoginResponse 成功 → 写 store + 返回 user', async () => {
    (mockLoginResponse as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      accessToken: 'a', refreshToken: 'r', expiresIn: 60, user: { username: 'u1', name: 'U', role: 'operator', loginTime: 1 },
    });
    const r = await performLogin({ username: 'u1', password: '1234' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.user.username).toBe('u1');
    expect(authStore.read()?.accessToken).toBe('a');
  });

  it('mock 模式: 抛异常 → 返回 auth_failed, 不写 store', async () => {
    (mockLoginResponse as unknown as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('密码错'));
    const r = await performLogin({ username: 'u1', password: '1234' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('auth_failed');
    expect(authStore.read()).toBeNull();
  });
});

describe('authActions.performLogout', () => {
  beforeEach(() => {
    authStore.clear();
    (authApi.logout as unknown as ReturnType<typeof vi.fn>).mockClear();
  });
  afterEach(() => {
    authStore.clear();
  });

  it('mock 模式不调 authApi.logout, 但清空 authStore + 返回 auth:null', async () => {
    authStore.write({ accessToken: 'a', refreshToken: 'r', expiresAt: 1, user: { username: 'u', name: 'U', role: 'operator', loginTime: 1 } });
    const r = await performLogout();
    expect(r).toEqual({ auth: null });
    expect(authStore.read()).toBeNull();
    expect(authApi.logout).not.toHaveBeenCalled();
  });
});
