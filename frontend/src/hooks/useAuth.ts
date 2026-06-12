/**
 * useAuth - 统一鉴权状态
 * 整合:
 *   - authApi (login/logout/me)
 *   - authStore (localStorage 同步)
 *   - http 拦截器 (401 → onUnauthorized)  ← 由 service/authBootstrap.ts 在 app 启动时注册, 此处不再重复注册
 *   - WsClient (token 注入 + 重启)
 */
import { useCallback, useEffect, useState } from 'react';
import { authApi, authStore, getWsClient, mockLoginResponse, mockLoginValidate } from '../service';
import type { LoginPayload } from '../service/authApi';
import { ApiError } from '../service/errors';
import { RUNTIME_CONFIG } from '../config/env';
import type { AuthUser } from '../types';

export interface UseAuthResult {
  user: AuthUser | null;
  isLoggedIn: boolean;
  /** access token 离过期多少秒 */
  expiresInSec: number;
  isRefreshing: boolean;
  loading: boolean;
  error: ApiError | undefined;
  login: (payload: LoginPayload) => Promise<boolean>;
  logout: () => Promise<void>;
  /** 重新拉取当前用户信息 */
  refreshUser: () => Promise<void>;
  /** 显式刷新 token (一般不需要, http 拦截器会自动) */
  refreshToken: () => Promise<boolean>;
}

export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<AuthUser | null>(() => authStore.read()?.user ?? null);
  const [expiresInSec, setExpiresInSec] = useState<number>(() => authStore.secondsToExpire());
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<ApiError | undefined>();

  // 401 拦截已由 service/authBootstrap.ts 在 main.tsx 启动时注册, 无需在此 useEffect 重复

  // 启动 ws (有 token 时)
  useEffect(() => {
    const ws = getWsClient();
    if (user && authStore.read()) {
      ws.start();
    } else {
      ws.stop();
    }
  }, [user]);

  // 周期性更新 expiresIn
  useEffect(() => {
    if (!user) return;
    const t = setInterval(() => setExpiresInSec(authStore.secondsToExpire()), 5000);
    return () => clearInterval(t);
  }, [user]);

  const login = useCallback(async (payload: LoginPayload) => {
    setLoading(true);
    setError(undefined);
    try {
      let res: { accessToken: string; refreshToken: string; expiresIn: number; user: AuthUser };
      if (RUNTIME_CONFIG.useMock) {
        if (!mockLoginValidate(payload)) {
          const err = new ApiError({
            kind: 'business', status: 200, code: 401,
            message: '用户名或密码错误 (mock 模式需 4+ 字符)',
          });
          setError(err);
          return false;
        }
        res = mockLoginResponse(payload);
      } else {
        res = await authApi.login(payload);
      }
      const stored = {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        expiresAt: Date.now() + res.expiresIn * 1000,
        user: res.user,
      };
      authStore.write(stored);
      setUser(res.user);
      setExpiresInSec(res.expiresIn);
      return true;
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError({
        kind: 'unknown', status: 0, code: 0,
        message: err instanceof Error ? err.message : String(err),
        cause: err,
      });
      setError(apiErr);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (!RUNTIME_CONFIG.useMock) {
        await authApi.logout().catch(() => {/* ignore */});
      }
    } finally {
      authStore.clear();
      setUser(null);
      setExpiresInSec(-1);
      try { getWsClient().stop(); } catch { /* ignore */ }
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (RUNTIME_CONFIG.useMock) return;
    try {
      const fresh = await authApi.me();
      const cur = authStore.read();
      if (cur) {
        const next = { ...cur, user: { ...cur.user, ...fresh } };
        authStore.write(next);
        setUser(next.user);
      }
    } catch {
      /* http 拦截器已处理 401 */
    }
  }, []);

  const refreshToken = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const auth = authStore.read();
      if (!auth) return false;
      const res = await fetch(RUNTIME_CONFIG.fullApiUrl + '/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: auth.refreshToken }),
      });
      if (!res.ok) return false;
      const json = (await res.json()) as { data: { accessToken: string; refreshToken: string; expiresIn: number } };
      const next = {
        ...auth,
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken || auth.refreshToken,
        expiresAt: Date.now() + json.data.expiresIn * 1000,
      };
      authStore.write(next);
      setExpiresInSec(json.data.expiresIn);
      return true;
    } catch {
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  return {
    user,
    isLoggedIn: !!user,
    expiresInSec,
    isRefreshing,
    loading,
    error,
    login,
    logout,
    refreshUser,
    refreshToken,
  };
}

/**
 * useCurrentUser - 轻量选择器
 * 适用于只需要读 user 的组件 (避免 useAuth() 完整版触发不必要的状态订阅)
 * 内部走 authStore (与 useAuth() 同源, 不会读到过期数据)
 */
export function useCurrentUser(): AuthUser | null {
  const [user, setUser] = useState<AuthUser | null>(() => authStore.read()?.user ?? null);
  // 监听跨 tab 的 authStore 变化, 保持多个 useCurrentUser 实例同步
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('genai-elm:auth')) {
        setUser(authStore.read()?.user ?? null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  return user;
}

// Mock 登录逻辑已抽到 service/authMock.ts
// 本文件只保留 useAuth / useCurrentUser 两个 hook

