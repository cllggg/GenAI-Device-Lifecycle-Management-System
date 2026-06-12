/**
 * P7-3 智脑问题缓存
 *  - 简单 LRU, 容量 20
 *  - 相似问题归一化 (去除标点/多余空格/常见停用词) 后匹配
 *  - 命中直接复用答案, 避免重复 plan + 渲染
 */

export interface CacheEntry<T = unknown> {
  key: string;
  query: string;
  result: T;
  ts: number;
}

const MAX_ENTRIES = 20;
const TTL_MS = 5 * 60 * 1000; // 5 分钟内有效

const STOP_WORDS = new Set([
  '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个',
  '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好',
  '自己', '这', '那', '请问', '怎么', '如何', '哪些', '哪个', '什么',
]);

/** 归一化: 去除标点/空格/停用词, 转小写 */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[,.?!;:，。？！；：、]/g, '')
    .split('')
    .filter((c) => !STOP_WORDS.has(c))
    .join('');
}

class LRUCache<T> {
  private map = new Map<string, CacheEntry<T>>();
  // P8-2: 统计指标
  private stats = { hits: 0, misses: 0, sets: 0 };

  getStats() {
    return {
      ...this.stats,
      size: this.map.size,
      hitRate: this.stats.hits + this.stats.misses === 0 ? 0 :
        this.stats.hits / (this.stats.hits + this.stats.misses),
    };
  }

  get(key: string): CacheEntry<T> | undefined {
    const entry = this.map.get(key);
    if (!entry) {
      this.stats.misses++;
      return undefined;
    }
    if (Date.now() - entry.ts > TTL_MS) {
      this.map.delete(key);
      this.stats.misses++;
      return undefined;
    }
    // 移到末尾 (最近使用)
    this.map.delete(key);
    this.map.set(key, entry);
    this.stats.hits++;
    return entry;
  }
  set(entry: CacheEntry<T>) {
    if (this.map.has(entry.key)) this.map.delete(entry.key);
    else if (this.map.size >= MAX_ENTRIES) {
      // 删除最久未用的
      const firstKey = this.map.keys().next().value;
      if (firstKey) this.map.delete(firstKey);
    }
    this.map.set(entry.key, entry);
    this.stats.sets++;
    this.persist();
  }
  clear() {
    this.map.clear();
    this.stats = { hits: 0, misses: 0, sets: 0 };
    this.persist();
  }
  size() { return this.map.size; }
  /** 显式记录一次命中 (供 findSimilar 等不走 get() 的路径使用) */
  recordHit() { this.stats.hits++; }
  /** 显式记录一次未命中 (供 findSimilar 等不走 get() 的路径使用) */
  recordMiss() { this.stats.misses++; }
  /**
   * 列出当前所有条目 (从最久未用到最近使用, LRU 顺序).
   * 供调试 / 监控使用, 不应被业务代码依赖其内部顺序.
   */
  entries(): IterableIterator<CacheEntry<T>> {
    return this.map.values();
  }
  /** 持久化到 localStorage (仅放元数据, 不放大 result) */
  private persist() {
    try {
      const list: CacheEntry<T>[] = [];
      this.map.forEach((v) => list.push(v));
      localStorage.setItem('genai-elm:query-cache-meta', JSON.stringify(
        list.map(({ key, query, ts }) => ({ key, query, ts }))
      ));
    } catch { /* ignore */ }
  }
}

const cache = new LRUCache<unknown>();

/** 查找相似问题 */
export function findSimilar<T = unknown>(query: string): CacheEntry<T> | null {
  const norm = normalize(query);
  if (!norm) return null;
  let best: CacheEntry<unknown> | null = null;
  let bestScore = 0;
  // 用 LRU.entries() 而非 cache['map'], 避免访问私有字段
  for (const entry of cache.entries()) {
    const score = similarity(norm, normalize(entry.query));
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }
  const hit = bestScore >= 0.7 ? best : null;
  // P8-2: 统计 hit/miss (相似度不足也算 miss)
  if (hit) cache.recordHit();
  else cache.recordMiss();
  // 调用方负责解读 result 字段的具体形状
  return hit as CacheEntry<T> | null;
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  // 字符集合重合度 (Jaccard 简化版)
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  setA.forEach((c) => { if (setB.has(c)) inter++; });
  return inter / Math.max(setA.size, setB.size);
}

/** 写入缓存 */
export function cacheResult<T = unknown>(query: string, result: T) {
  cache.set({
    key: normalize(query),
    query,
    result,
    ts: Date.now(),
  });
}

export function clearCache() {
  cache.clear();
}

export function cacheSize() {
  return cache.size();
}

export function cacheStats() {
  return cache.getStats();
}

/** 调试用: 列出当前所有缓存条目 */
export function cacheList(): Array<{ key: string; query: string; ts: number; age: number }> {
  const now = Date.now();
  const list: Array<{ key: string; query: string; ts: number; age: number }> = [];
  // 用公开的 entries() 而非访问私有 map
  for (const entry of cache.entries()) {
    list.push({ key: entry.key, query: entry.query, ts: entry.ts, age: now - entry.ts });
  }
  return list;
}
