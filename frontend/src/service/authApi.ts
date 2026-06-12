/**
 * 鉴权 API
 * 后端约定:
 *   POST /auth/login    { username, password } → { accessToken, refreshToken, expiresIn, user }
 *   POST /auth/logout   无 body, 清服务端 session
 *   POST /auth/refresh  { refreshToken }        → { accessToken, refreshToken?, expiresIn }
 *   GET  /auth/me                                 → AuthUser (含权限/角色)
 */
import http from './http';
import type { AuthUser, UserRole } from '../types';

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  /** 相对秒数 */
  expiresIn: number;
  user: AuthUser;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    return http.post<LoginResponse>('/auth/login', payload, { noAuth: true });
  },

  async logout(): Promise<void> {
    return http.post<void>('/auth/logout');
  },

  async me(): Promise<AuthUser & { permissions: string[] }> {
    return http.get<AuthUser & { permissions: string[] }>('/auth/me');
  },

  /** 改密 */
  async changePassword(payload: { oldPassword: string; newPassword: string }): Promise<void> {
    return http.post<void>('/auth/change-password', payload);
  },

  /** 当前用户角色 (RBAC 校验) */
  async fetchRole(): Promise<UserRole> {
    return http.get<UserRole>('/auth/role');
  },
};
