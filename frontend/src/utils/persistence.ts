/**
 * 统一持久化层 (Step 4.3)
 *
 * 目标: 项目内 3 套存储 (localStorage / IndexedDB / 内存) 用同一个 API,
 *       避免散落的 try/catch + JSON.parse + 容错代码.
 *
 * 设计:
 *   - 命名空间 `kv` 给所有 key 加项目前缀 ('genai-elm:'), 防冲突 + 方便一键清理
 *   - sync (localStorage) 适合小数据 (settings / auth token / 缓存元数据)
 *   - async (IndexedDB)  适合大数据 (devices / workOrders / parts / documents / qa)
 *   - memory 仅用于测试 / SSR
 *
 * 用法:
 *   import { persistence } from '@/utils/persistence';
 *   persistence.sync.set('settings', { theme: 'dark' });
 *   const s = persistence.sync.get<{theme: string}>('settings');
 *   await persistence.async.set('devices', [...bigList]);
 *   const list = await persistence.async.get<Device[]>('devices');
 */

const PROJECT_PREFIX = 'genai-elm:';

// ============== 同步 (localStorage) ==============

const syncStore = {
  /**
   * 读: 返回已 JSON.parse 的对象, 不存在返回 null
   *  - 容错: 解析失败返回 null (避免 1 个坏 key 拖垮整个启动)
   */
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(PROJECT_PREFIX + key);
      if (raw == null) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },

  /**
   * 写: JSON.stringify, 配额溢出时静默失败 (清缓存后重试)
   */
  set(key: string, value: unknown): boolean {
    try {
      localStorage.setItem(PROJECT_PREFIX + key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  remove(key: string): void {
    try { localStorage.removeItem(PROJECT_PREFIX + key); } catch { /* ignore */ }
  },

  clear(): void {
    try {
      const prefix = PROJECT_PREFIX;
      const toDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) toDelete.push(k);
      }
      toDelete.forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  },

  /** 测试 / 调试用: 列出所有 key (去掉前缀) */
  listKeys(): string[] {
    const out: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PROJECT_PREFIX)) out.push(k.slice(PROJECT_PREFIX.length));
      }
    } catch { /* ignore */ }
    return out;
  },
};

// ============== 异步 (IndexedDB + localStorage 降级) ==============

const IDB_DB = 'genai-elm';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;
const LS_FALLBACK_PREFIX = 'idb-fallback:';

let idbPromise: Promise<IDBDatabase> | null = null;
let fallbackWarned = false;

function openIdb(): Promise<IDBDatabase> {
  if (idbPromise) return idbPromise;
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB not available'));
  }
  idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return idbPromise;
}

function idbReq<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function withStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return openIdb().then((db) => db.transaction(IDB_STORE, mode).objectStore(IDB_STORE));
}

const asyncStore = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const store = await withStore('readonly');
      const v = await idbReq<T | undefined>(store.get(key) as IDBRequest<T | undefined>);
      return (v ?? null) as T | null;
    } catch {
      return syncStore.get<T>(LS_FALLBACK_PREFIX + key);
    }
  },

  async set(key: string, value: unknown): Promise<boolean> {
    try {
      const store = await withStore('readwrite');
      await idbReq(store.put(value, key));
      return true;
    } catch {
      if (!fallbackWarned) {
         
        console.warn('[persistence] IDB 不可用, 降级到 localStorage (大数据可能溢出)');
        fallbackWarned = true;
      }
      return syncStore.set(LS_FALLBACK_PREFIX + key, value);
    }
  },

  async remove(key: string): Promise<void> {
    try {
      const store = await withStore('readwrite');
      await idbReq(store.delete(key));
    } catch {
      syncStore.remove(LS_FALLBACK_PREFIX + key);
    }
  },

  async clear(): Promise<void> {
    try {
      const store = await withStore('readwrite');
      await idbReq(store.clear());
    } catch {
      // 清掉所有 idb-fallback: 前缀
      syncStore.listKeys()
        .filter((k) => k.startsWith(LS_FALLBACK_PREFIX))
        .forEach((k) => syncStore.remove(k));
    }
  },

  /** 批量写一次事务, 5-10x 更快 */
  async setMany(entries: Array<[string, unknown]>): Promise<void> {
    if (entries.length === 0) return;
    try {
      const db = await openIdb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        entries.forEach(([k, v]) => store.put(v, k));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      entries.forEach(([k, v]) => syncStore.set(LS_FALLBACK_PREFIX + k, v));
    }
  },
};

// ============== 内存 (测试用) ==============

const memoryStore = (() => {
  const map = new Map<string, unknown>();
  return {
    get: <T>(key: string): T | null => (map.has(key) ? (map.get(key) as T) : null),
    set: (key: string, value: unknown) => { map.set(key, value); },
    remove: (key: string) => { map.delete(key); },
    clear: () => { map.clear(); },
  };
})();

export const persistence = {
  sync: syncStore,
  async: asyncStore,
  memory: memoryStore,
  /** 项目前缀, 调试时定位归属 */
  prefix: PROJECT_PREFIX,
};
