/**
 * 鉴权启动时注册 (Step 1.5)
 *
 * 作用: 在 main.tsx 顶部 import 即生效, 确保 401 拦截 + token 刷新钩子
 *   永远在线, 不会被某个组件 unmount 解除.
 *
 * 与 hooks/useAuth 的区别:
 *   - 这里只做"全局一次"注册 (setOnUnauthorized / setOnError)
 *   - useAuth 仍负责 user 状态读写 / login / logout / refreshUser 等业务操作
 */
import { interceptors } from './http';
import { authStore } from './authStore';
import { getWsClient } from './wsClient';
import { ApiError } from './errors';

const REDIRECT_KEY = '__genai_elm:auth_redirect__';

let installed = false;

export function installAuthInterceptors() {
  if (installed) return;
  installed = true;

  const ws = getWsClient();

  interceptors.setOnUnauthorized(() => {
    authStore.clear();
    try { ws.stop(); } catch { /* ignore */ }
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
      try { sessionStorage.setItem(REDIRECT_KEY, window.location.pathname + window.location.search); } catch { /* ignore */ }
      window.location.href = '/login';
    }
  });

  interceptors.setOnError((err: ApiError) => {
    if (err.status === 401) return; // 已由 onUnauthorized 处理
    // 业务错误 (>0 code 且非 401) 不在此处 toast, 由 UI 层决定
  });
}

// 模块加载时即注册 (main.tsx 已 import, 触发副作用)
installAuthInterceptors();

/** 供测试或特殊场景重置 */
export function _resetAuthInterceptorsForTest() {
  installed = false;
}
