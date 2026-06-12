/**
 * P7-4 IndexedDB 简易封装
 *  - 解决 localStorage 容量 5-10MB 限制, 避免大列表 (工单/告警/QA 经验库) 序列化阻塞
 *  - 提供类 localStorage 的简单 KV API: get/set/remove/clear
 *  - 失败时自动降级到 localStorage
 *  - 单 DB, 统一 store
 */

const DB_NAME = 'genai-elm';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBDatabase> | null = null;
let fallbackWarned = false;

function isAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  if (!isAvailable()) {
    return Promise.reject(new Error('IndexedDB not available'));
  }
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function withStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await openDB();
  return db.transaction(STORE_NAME, mode).objectStore(STORE_NAME);
}

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** 读取 */
export async function idbGet<T = unknown>(key: string): Promise<T | null> {
  try {
    const store = await withStore('readonly');
    const value = await promisify<T | undefined>(store.get(key) as IDBRequest<T | undefined>);
    return (value ?? null) as T | null;
  } catch {
    return lsFallbackGet<T>(key);
  }
}

/** 写入 (覆盖) */
export async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const store = await withStore('readwrite');
    await promisify(store.put(value, key));
  } catch {
    lsFallbackSet(key, value);
  }
}

/** 删除 */
export async function idbRemove(key: string): Promise<void> {
  try {
    const store = await withStore('readwrite');
    await promisify(store.delete(key));
  } catch {
    lsFallbackRemove(key);
  }
}

/** 清空整个 store */
export async function idbClear(): Promise<void> {
  try {
    const store = await withStore('readwrite');
    await promisify(store.clear());
  } catch {
    lsFallbackClear();
  }
}

/** 批量写入 (一次事务, 比多次 idbSet 快 5-10 倍) */
export async function idbSetMany(entries: Array<[string, unknown]>): Promise<void> {
  if (entries.length === 0) return;
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      entries.forEach(([k, v]) => store.put(v, k));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    entries.forEach(([k, v]) => lsFallbackSet(k, v));
  }
}

// ============== localStorage 降级 ==============
function lsKey(k: string) { return `idb-fallback:${k}`; }

function lsFallbackGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(lsKey(key));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function lsFallbackSet(key: string, value: unknown) {
  if (!fallbackWarned) {
    console.warn('[idb] 降级到 localStorage, 数据量大时可能溢出');
    fallbackWarned = true;
  }
  try {
    localStorage.setItem(lsKey(key), JSON.stringify(value));
  } catch {
    // 静默失败
  }
}

function lsFallbackRemove(key: string) {
  try { localStorage.removeItem(lsKey(key)); } catch { /* ignore */ }
}

function lsFallbackClear() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('idb-fallback:'))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

/** 同步版便捷 API (适合初始化场景) - 优先 localStorage, 异步异步回填 */
// 注: 该对象暂未在业务中使用, 留作 hook/store 之外的直接调用入口.
// 如长期未用, 可在下个迭代删除.
export const idb = {
  get: idbGet,
  set: idbSet,
  remove: idbRemove,
  clear: idbClear,
  setMany: idbSetMany,
};
