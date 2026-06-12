/**
 * P8-2 智脑调试面板
 *  - 实时显示最近 50 次 query 的事件流
 *  - 统计: 总数 / 命中数 / 平均耗时 / P95 / 命中率
 *  - 缓存内容: 当前 LRU 内的所有问题
 *  - 折叠时不干扰界面, 浮窗式
 */
import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { Tooltip } from 'antd';
import {
  subscribeCopilotEvents,
  clearCopilotEvents,
  copilotStats,
  type CopilotEvent,
} from '../copilot/events';
import { cacheList, clearCache, cacheSize } from '../copilot/cache';

function fmtTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('zh-CN', { hour12: false });
}
function fmtMs(ms: number): string {
  return ms < 1 ? '<1ms' : ms < 1000 ? `${ms.toFixed(0)}ms` : `${(ms / 1000).toFixed(2)}s`;
}

const CopilotDebug: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'events' | 'cache'>('events');
  const [events, setEvents] = useState<CopilotEvent[]>([]);
  const [cacheEntries, setCacheEntries] = useState<ReturnType<typeof cacheList>>([]);

  useEffect(() => {
    if (!open) return;
    return subscribeCopilotEvents((list) => {
      setEvents(list);
      setCacheEntries(cacheList());
    });
  }, [open]);

  const stats = copilotStats();

  if (!open) {
    return (
      <Tooltip title={`智脑调试 · 调用 ${stats.total} 次 · 命中率 ${(stats.hitRate * 100).toFixed(0)}%`} placement="right">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="打开智脑调试面板"
          className="fixed bottom-36 left-4 z-50 h-12 pl-3 pr-4 rounded-full bg-white/95 backdrop-blur text-slate-700 shadow-lg hover:shadow-xl hover:bg-white active:scale-95 transition-all flex items-center gap-2 border border-slate-200"
        >
          <span className="w-8 h-8 rounded-full bg-cyan-100 text-cyan-600 flex items-center justify-center">
            <Bot size={18} />
          </span>
          <span className="text-sm font-semibold">智脑</span>
          <span className="text-xs text-slate-400 font-mono tabular-nums">{stats.total}</span>
        </button>
      </Tooltip>
    );
  }

  return (
    <div
      className="fixed bottom-36 left-4 z-50 w-[420px] h-[520px] rounded-xl bg-slate-900/97 text-slate-100 shadow-2xl border border-slate-700 text-xs font-mono overflow-hidden flex flex-col"
      role="status"
      aria-label="智脑调试面板"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
        <span className="font-semibold tracking-wider">🤖 COPILOT DEBUG</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭智脑调试面板"
          className="text-slate-400 hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* 统计概览 */}
      <div className="grid grid-cols-4 gap-2 p-2 bg-slate-800/40 border-b border-slate-700 text-center">
        <Stat label="查询" value={String(stats.total)} />
        <Stat label="命中" value={`${(stats.hitRate * 100).toFixed(0)}%`} />
        <Stat label="平均" value={fmtMs(stats.avgDuration)} />
        <Stat label="P95" value={fmtMs(stats.p95Duration)} />
      </div>

      {/* Tab */}
      <div className="flex border-b border-slate-700">
        {(['events', 'cache'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 py-1.5 transition-colors ${
              tab === t ? 'bg-slate-700/50 text-cyan-300' : 'text-slate-400 hover:bg-slate-800/50'
            }`}
          >
            {t === 'events' ? `事件 (${events.length})` : `缓存 (${cacheSize()})`}
          </button>
        ))}
      </div>

      {/* 内容 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
        {tab === 'events' ? (
          events.length === 0 ? (
            <Empty text="还没有任何智脑查询事件" />
          ) : (
            events.map((e) => (
              <div
                key={e.id}
                className={`p-2 rounded border ${
                  e.hit
                    ? 'border-cyan-700/50 bg-cyan-900/20'
                    : 'border-slate-700/50 bg-slate-800/30'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-500 text-[10px]">{fmtTime(e.ts)}</span>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span style={{ color: e.hit ? '#22D3EE' : '#94A3B8' }}>
                      {e.hit ? `⚡命中 · 匹配 "${e.matchedQuery}"` : '🔍 新查询'}
                    </span>
                    <span className="text-slate-500">{fmtMs(e.durationMs)}</span>
                  </div>
                </div>
                <div className="truncate" title={e.query}>
                  <span className="text-slate-300">Q:</span> {e.query}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  步骤 {e.planSteps} · 答案 {e.finalLength} 字符
                </div>
              </div>
            ))
          )
        ) : cacheEntries.length === 0 ? (
          <Empty text="缓存为空" />
        ) : (
          cacheEntries.map((c, i) => (
            <div
              key={c.key}
              className="p-2 rounded border border-slate-700/50 bg-slate-800/30"
            >
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>#{i + 1}</span>
                <span>{Math.floor(c.age / 1000)}s ago</span>
              </div>
              <div className="truncate mt-0.5" title={c.query}>{c.query}</div>
            </div>
          ))
        )}
      </div>

      {/* 操作栏 */}
      <div className="flex border-t border-slate-700 text-[11px]">
        <button
          type="button"
          onClick={() => { clearCopilotEvents(); }}
          className="flex-1 py-1.5 text-slate-300 hover:bg-slate-800/50 border-r border-slate-700"
        >
          清空事件
        </button>
        <button
          type="button"
          onClick={() => { clearCache(); setCacheEntries([]); }}
          className="flex-1 py-1.5 text-rose-300 hover:bg-rose-900/30"
        >
          清空缓存
        </button>
      </div>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div className="text-slate-500 text-[10px]">{label}</div>
    <div className="font-semibold text-cyan-300">{value}</div>
  </div>
);

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div className="text-center text-slate-500 py-8 text-xs">{text}</div>
);

export default CopilotDebug;
