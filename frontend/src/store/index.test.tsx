/**
 * store.login / logout 与 service/authStore 的联动测试
 *
 * 验证目标:
 *   - 登录成功后, state.auth 同步为 AuthUser
 *   - 登录成功后, authStore (localStorage) 写入了 access/refresh token
 *   - 登录失败 (密码过短 / 用户名为空) 返回 false, 状态保持 null
 *   - 登出后清空 authStore, state.auth 回到 null
 *   - useAuth selector 在 store 变化后返回当前用户
 */
import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { StoreProvider } from './index';
import { useStore, useStoreAuth } from './selectors';
import { authStore } from '../service/authStore';

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <StoreProvider>{children}</StoreProvider>
);

describe('store auth 联动 (与 authStore 同一来源)', () => {
  beforeEach(() => {
    authStore.clear();
    localStorage.clear();
  });

  it('login 失败 (密码过短) 不会写入 authStore', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    let ok = true;
    await act(async () => {
      ok = await result.current.login('admin', '1');
    });
    expect(ok).toBe(false);
    expect(authStore.read()).toBeNull();
    expect(result.current.state.auth).toBeNull();
  });

  it('login 成功会同时写 state.auth 与 authStore', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    let ok = false;
    await act(async () => {
      ok = await result.current.login('admin', 'demo1234');
    });
    expect(ok).toBe(true);
    expect(result.current.state.auth).not.toBeNull();
    expect(result.current.state.auth?.role).toBe('admin');
    const stored = authStore.read();
    expect(stored).not.toBeNull();
    expect(stored?.accessToken).toMatch(/^mock-access-/);
    expect(stored?.refreshToken).toMatch(/^mock-refresh-/);
    expect(stored?.user.role).toBe('admin');
  });

  it('logout 清空 authStore + state.auth', async () => {
    const { result } = renderHook(() => useStore(), { wrapper });
    await act(async () => {
      await result.current.login('engineer1', 'demo1234');
    });
    expect(authStore.read()).not.toBeNull();

    await act(async () => {
      await result.current.logout();
    });
    expect(authStore.read()).toBeNull();
    expect(result.current.state.auth).toBeNull();
  });

  it('useAuth selector 在登录后返回当前用户', async () => {
    const { result: storeHook } = renderHook(() => useStore(), { wrapper });
    const { result: authHook } = renderHook(() => useStoreAuth(), { wrapper });
    expect(authHook.current).toBeNull();
    await act(async () => {
      await storeHook.current.login('op1', 'demo1234');
    });
    expect(authHook.current).not.toBeNull();
    expect(authHook.current?.role).toBe('operator');
  });
});

