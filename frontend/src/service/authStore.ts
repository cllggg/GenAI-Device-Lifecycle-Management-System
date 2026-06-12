/**
 * 鉴权 token 持久化 (localStorage 同步, 避免 IDB 异步阻塞首屏)
 * - 存 access + refresh + 用户信息
 * - 监听 storage 事件, 实现多 tab 登出
 * - Step 4.3: 走统一 persistence.sync, 避免散落 try/catch
 */
import { persistence } from '../utils/persistence';
import type { AuthUser } from '../types';

const KEY = 'auth';

export interface StoredAuth {
  accessToken: string;
  refreshToken: string;
  /** token 过期时间戳 (ms) */
  expiresAt: number;
  user: AuthUser;
}

export const authStore = {
  read(): StoredAuth | null {
    const v = persistence.sync.get<StoredAuth>(KEY);
    if (!v || !v.accessToken || !v.user) return null;
    return v;
  },

  write(auth: StoredAuth) {
    persistence.sync.set(KEY, auth);
  },

  clear() {
    persistence.sync.remove(KEY);
  },

  /** access token 离过期还有多少秒, 负数表示已过期 */
  secondsToExpire(): number {
    const a = this.read();
    if (!a) return -1;
    return Math.floor((a.expiresAt - Date.now()) / 1000);
  },

  isAccessExpiringSoon(withinSec = 60): boolean {
    const left = this.secondsToExpire();
    return left >= 0 && left < withinSec;
  },

  isLoggedIn(): boolean {
    const a = this.read();
    return !!a && a.expiresAt > Date.now();
  },
};

// 跨 tab 同步登出
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key && e.key === persistence.prefix + KEY && !e.newValue) {
      // 另一个 tab 登出了, 当前 tab 强制跳登录
      // 避免在登录页死循环
      if (!location.pathname.startsWith('/login')) {
        location.href = '/login';
      }
    }
  });
}
