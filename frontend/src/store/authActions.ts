/**
 * 抽离的 auth action (Step 2.3)
 *
 * 把 store/index.tsx 内 login/logout 的副作用 + token 持久化逻辑提到独立模块.
 * 返回结构化结果, 调用方负责 dispatch.
 *
 * 优势:
 *  - 纯函数式 + 异步, 不依赖 React hooks, 容易单测
 *  - 未来若切换 token 存储方案 (cookie / secure storage), 只改这一处
 */
import { authApi, authStore, mockLoginResponse } from '../service';
import { RUNTIME_CONFIG } from '../config/env';
import type { AuthUser } from '../types';

export interface LoginInput {
  username: string;
  password: string;
}

export interface LoginOk {
  ok: true;
  user: AuthUser;
}

export interface LoginErr {
  ok: false;
  reason: 'invalid_input' | 'auth_failed';
}

export type LoginResult = LoginOk | LoginErr;

/** 登录前置校验: 用户名非空 + 密码至少 4 位 (与原 store 行为一致) */
export function validateLoginInput({ username, password }: LoginInput): boolean {
  return Boolean(username.trim()) && password.length >= 4;
}

/**
 * 执行登录. 成功时把 token 写入 authStore (localStorage), 返回 { ok:true, user };
 * 失败时返回 { ok:false, reason }, 不抛异常 (避免上层还要写 try/catch).
 */
export async function performLogin(input: LoginInput): Promise<LoginResult> {
  const payload = { username: input.username.trim(), password: input.password };
  if (!validateLoginInput(payload)) return { ok: false, reason: 'invalid_input' };
  try {
    const res = RUNTIME_CONFIG.useMock
      ? await Promise.resolve(mockLoginResponse(payload))
      : await authApi.login(payload);
    authStore.write({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      expiresAt: Date.now() + res.expiresIn * 1000,
      user: res.user,
    });
    return { ok: true, user: res.user };
  } catch {
    return { ok: false, reason: 'auth_failed' };
  }
}

/**
 * 登出. 真实环境会调一次后端 logout (best-effort, 失败也继续清本地),
 * 然后清空 authStore + 返回新 auth=null 供调用方 dispatch.
 */
export async function performLogout(): Promise<{ auth: null }> {
  try {
    if (!RUNTIME_CONFIG.useMock) await authApi.logout().catch(() => undefined);
  } finally {
    authStore.clear();
  }
  return { auth: null };
}
