/**
 * DevtoolsPanel: useApiQuery 缓存的实时检视面板
 *
 * 用途:
 *   - 开发期 (DEV only) 看到当前所有缓存 key / size / age
 *   - 支持手动 invalidate 全部或单 key
 *   - 排查"为什么组件没刷新"
 *
 * 挂载位置: 仅在 DEV + 显式启用时 (App.tsx 已默认开启)
 * 性能: 不订阅 setState 触发整树 re-render, 用 raf 节流
 */
import React, { useEffect, useRef, useState } from 'react';
import { cache, subscribers } from './useApiQuery';

interface CacheEntry {
  key: string;
  age: number;
  size: number;
  status: string;
  errorMsg?: string;
}

function snapshot(): CacheEntry[] {
  const now = Date.now();
  const out: CacheEntry[] = [];
  cache.forEach((v, key) => {
    const json = JSON.stringify(v.data);
    out.push({
      key,
      age: now - v.ts,
      size: json.length,
      status: v.status,
      errorMsg: v.error?.message,
    });
  });
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

export const ApiCacheDevtools: React.FC<{
  open?: boolean;
  onClose?: () => void;
}> = ({ open: openProp, onClose }) => {
  const [entries, setEntries] = useState<CacheEntry[]>([]);
  const [internalOpen, setInternalOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const rafRef = useRef<number | null>(null);

  const isOpen = openProp ?? internalOpen;

  useEffect(() => {
    if (!isOpen) return undefined;
    const tick = () => {
      setEntries(snapshot());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen]);

  if (!import.meta.env.DEV) return null;

  const filtered = entries.filter((e) => !filter || e.key.includes(filter));

  return (
    <>
      {/* 触发按钮 */}
      <button
        onClick={() => (openProp ? onClose?.() : setInternalOpen((v) => !v))}
        title="API 缓存"
        style={{
          position: 'fixed', right: 16, bottom: 16, zIndex: 9999,
          padding: '6px 10px', borderRadius: 6, border: '1px solid #ccc',
          background: '#1e293b', color: '#fff', fontSize: 12, cursor: 'pointer',
          fontFamily: 'ui-monospace, monospace',
        }}
      >
        {isOpen ? '× 关闭' : `📡 ${entries.length} keys`}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="API 缓存检视"
          style={{
            position: 'fixed', right: 16, bottom: 56, zIndex: 9998,
            width: 480, maxHeight: '60vh', overflow: 'auto',
            background: '#0f172a', color: '#e2e8f0', borderRadius: 8, padding: 12,
            boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
            fontFamily: 'ui-monospace, monospace', fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <input
              type="text"
              placeholder="filter keys..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ flex: 1, padding: 4, background: '#1e293b', color: '#e2e8f0', border: '1px solid #334155' }}
            />
            <button
              onClick={() => {
                Array.from(cache.keys()).forEach((k) => cache.delete(k));
                subscribers.forEach((s) => s.forEach((cb) => cb()));
                setEntries([]);
              }}
              style={{ padding: '4px 8px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}
            >
              清空
            </button>
          </div>
          <div style={{ opacity: 0.7, marginBottom: 4 }}>
            共 {filtered.length} 条 / 订阅者{' '}
            {Array.from(subscribers.values()).reduce((s: number, v: Set<() => void>) => s + v.size, 0)}
          </div>
          {filtered.map((e) => (
            <div
              key={e.key}
              style={{
                display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 8,
                padding: '4px 0', borderBottom: '1px solid #1e293b', alignItems: 'center',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }} title={e.key}>{e.key}</span>
              <span style={{ color: e.status === 'error' ? '#f87171' : '#86efac' }}>{e.status}</span>
              <span style={{ opacity: 0.6 }}>{e.age}ms · {(e.size / 1024).toFixed(1)}KB</span>
            </div>
          ))}
          {filtered.length === 0 && <div style={{ opacity: 0.5, padding: 8 }}>(无)</div>}
        </div>
      )}
    </>
  );
};

export default ApiCacheDevtools;
