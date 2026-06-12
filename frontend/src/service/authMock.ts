/**
 * Mock 鉴权 (USE_MOCK=true 时由 useAuth / store.login 共同调用)
 * - 集中维护"用户名→角色"映射 + 4 字符密码长度校验
 * - 避免 hooks/useAuth.ts 与 store/index.tsx 两份重复实现
 * - 接真实 IAM 时, 本文件整体删除即可
 */
import type { AuthUser } from '../types';
import type { LoginPayload, LoginResponse } from './authApi';

const ROLE_LABELS: Record<string, string> = {
  admin: '系统管理员',
  engineer: '运维工程师',
  operator: '车间操作员',
  viewer: '访客观摩',
};

export function detectRole(username: string): 'admin' | 'engineer' | 'operator' | 'viewer' {
  const u = username.trim().toLowerCase();
  if (u.includes('admin') || u.includes('管理')) return 'admin';
  if (u.includes('op') || u.includes('操作') || u.includes('worker')) return 'operator';
  if (u.includes('view') || u.includes('guest') || u.includes('访客') || u.includes('观摩')) return 'viewer';
  return 'engineer';
}

export function mockLoginValidate(payload: LoginPayload): boolean {
  return !!(payload.username.trim() && payload.password.length >= 4);
}

export function mockLoginResponse(payload: LoginPayload): LoginResponse {
  const role = detectRole(payload.username);
  const username = payload.username.trim();
  const user: AuthUser = {
    username,
    name: `${username} (${ROLE_LABELS[role]})`,
    role,
    loginTime: Date.now(),
  };
  return {
    accessToken: 'mock-access-' + Math.random().toString(36).slice(2),
    refreshToken: 'mock-refresh-' + Math.random().toString(36).slice(2),
    expiresIn: 3600,
    user,
  };
}
