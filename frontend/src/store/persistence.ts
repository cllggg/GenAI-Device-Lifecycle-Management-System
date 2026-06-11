/**
 * P7-4 持久化层 (从 store/index.tsx 抽出, 让 Provider 只负责状态与派发)
 *
 * 策略:
 *  - 大对象 (devices/workOrders/parts/documents/qa/hierarchy/feedback) → IndexedDB
 *  - 小对象 (settings) → localStorage (同步读取, 首屏快)
 *  - 状态字段 (alerts/lineStats/chatMessages) → 不持久化, 每次重置
 *  - auth → 由 service/authStore 单独管理 (含 token), 此处只读取 user 字段
 */
import { idbGet, idbSet, idbRemove } from '../utils/idb';
import type { AppSettings, AuthUser } from '../types';
import type { State } from './reducer';
import { authStore, type StoredAuth } from '../service';

export const IDB_KEY = 'genai-elm:state-bulk';
export const LS_KEY = 'genai-elm:state-lite';

/** 轻量字段: 走 localStorage (同步) */
export interface LiteState {
  settings: AppSettings;
}

/** 大对象字段: 走 IndexedDB (异步) */
export type BulkState = Pick<
  State,
  'devices' | 'workOrders' | 'parts' | 'documents' | 'qa' | 'hierarchy' | 'feedback'
>;

/** 从全量 state 提取轻量子集 */
export function pickLite(state: State): LiteState {
  return { settings: state.settings };
}

/** 从全量 state 提取大对象子集 (忽略 alerts/lineStats/chatMessages/settings/auth) */
export function pickBulk(state: State): BulkState {
  return {
    devices: state.devices,
    workOrders: state.workOrders,
    parts: state.parts,
    documents: state.documents,
    qa: state.qa,
    hierarchy: state.hierarchy,
    feedback: state.feedback,
  };
}

/**
 * 加载: localStorage(同步快) + IndexedDB(异步) + authStore.authUser
 *  - 任一来源失败, 静默回落至 initial
 *  - 内存态字段 (alerts/lineStats/chatMessages) 一律用 initial 的值
 */
export async function loadPersisted(initial: State): Promise<State> {
  // 1. 同步读 localStorage (settings)
  let lite: Partial<LiteState> | null = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) lite = JSON.parse(raw) as Partial<LiteState>;
    }
  } catch {
    // JSON 解析失败 / LS 不可用 → 忽略
  }

  // 2. 异步读 IndexedDB (大对象)
  let bulk: Partial<BulkState> | null = null;
  try {
    const idbRaw = await idbGet<Partial<BulkState>>(IDB_KEY);
    if (idbRaw) bulk = idbRaw;
  } catch {
    // IDB 读取失败 → 忽略
  }

  // 3. auth 由 service/authStore 单独管理, 这里只读 user
  let authUser: AuthUser | null = null;
  try {
    const stored: StoredAuth | null = authStore.read();
    if (stored && stored.expiresAt > Date.now()) authUser = stored.user;
  } catch {
    // ignore
  }

  return {
    ...initial,
    ...(lite || {}),
    ...(bulk || {}),
    auth: authUser,
  };
}

/**
 * 写 localStorage (settings). 失败 (quota / 隐私模式) 时静默.
 */
export function persistLite(state: State): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LS_KEY, JSON.stringify(pickLite(state)));
  } catch {
    // quota 满 / 序列化失败 → 静默
  }
}

/**
 * 写 IndexedDB (大对象). 返回 Promise<boolean> 表示是否成功, 失败 (quota / 序列化错误) 时不抛.
 */
export async function persistBulk(state: State): Promise<boolean> {
  try {
    await idbSet(IDB_KEY, pickBulk(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * 清空所有持久化数据 (登出/重置场景使用).
 * - 不清 localStorage 里其他键
 */
export async function clearPersisted(): Promise<void> {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
  try {
    await idbRemove(IDB_KEY);
  } catch {
    // ignore
  }
}

// ==== authStore 适配器 ====
// auth 由 service/authStore 单独管理 (含 token), 此处只读取 user 字段
// service 模块不依赖 store, 无循环风险
// (import 已统一在文件顶部, 这里保留注释说明职责边界)
