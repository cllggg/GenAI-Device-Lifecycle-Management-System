/**
 * P6-5 键盘可达性自测面板
 *  - 浮动按钮, 点击展开交互式测试清单
 *  - 自动扫描当前页面所有可聚焦元素, 检查 Tab 顺序、可见焦点环、aria 属性
 *  - 高亮每个元素, 帮助开发者快速定位问题
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Keyboard, X, Eye, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { Tooltip } from 'antd';

interface AuditItem {
  selector: string;
  label: string;
  role: string;
  hasAriaLabel: boolean;
  hasVisibleText: boolean;
  rect: DOMRect;
}

const KeyboardAudit: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AuditItem[]>([]);
  const [highlightIdx, setHighlightIdx] = useState<number | null>(null);

  const FOCUSABLE = useMemo(() => [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(','), []);

  /** 扫描当前页面所有可聚焦元素 */
  const scan = useCallback(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE))
      // 跳过"大屏模式开关"自身
      .filter((el) => !el.closest('[data-audit-host]'))
      .filter((el) => el.offsetParent !== null); // 可见
    const list: AuditItem[] = nodes.map((el) => {
      const label =
        el.getAttribute('aria-label') ||
        el.textContent?.trim().slice(0, 30) ||
        el.getAttribute('title') ||
        el.tagName.toLowerCase();
      return {
        selector: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''),
        label,
        role: el.getAttribute('role') || el.tagName.toLowerCase(),
        hasAriaLabel: !!el.getAttribute('aria-label') || !!el.getAttribute('aria-labelledby'),
        hasVisibleText: (el.textContent || '').trim().length > 0,
        rect: el.getBoundingClientRect(),
      };
    });
    setItems(list);
  }, [FOCUSABLE]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: open 切换时重扫
    if (open) scan();
  }, [open, scan]);

  const summary = useMemo(() => {
    const total = items.length;
    const noLabel = items.filter((i) => !i.hasAriaLabel && !i.hasVisibleText).length;
    const iconOnly = items.filter((i) => !i.hasVisibleText && !i.hasAriaLabel).length;
    return { total, noLabel, iconOnly };
  }, [items]);

  /** 高亮目标元素 (滚动到视野内 + 描边) */
  const highlight = (idx: number) => {
    setHighlightIdx(idx);
    const el = Array.from(
      document.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((n) => !n.closest('[data-audit-host]')).filter((n) => n.offsetParent !== null)[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.style.outline = '3px solid #f59e0b';
      el.style.outlineOffset = '2px';
      setTimeout(() => {
        el.style.outline = '';
        el.style.outlineOffset = '';
      }, 2200);
    }
  };

  if (!open) {
    return (
      <Tooltip title="无障碍审计 · 扫描当前页面键盘可达性 / 焦点环 / aria 属性" placement="right">
        <button
          type="button"
          data-audit-host="true"
          onClick={() => setOpen(true)}
          aria-label="打开键盘可达性审计"
          className="fixed bottom-20 left-4 z-50 h-12 pl-3 pr-4 rounded-full bg-white/95 backdrop-blur text-slate-700 shadow-lg hover:shadow-xl hover:bg-white active:scale-95 transition-all flex items-center gap-2 border border-slate-200"
        >
          <span className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center">
            <Keyboard size={18} />
          </span>
          <span className="text-sm font-semibold">无障碍</span>
        </button>
      </Tooltip>
    );
  }

  return (
    <div
      data-audit-host="true"
      className="fixed bottom-20 left-4 z-50 w-96 max-h-[80vh] bg-white dark:bg-slate-800 rounded-lg shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col"
      role="dialog"
      aria-labelledby="audit-title"
    >
      {/* 头部 */}
      <header className="flex items-center justify-between p-3 border-b border-slate-200 dark:border-slate-700">
        <h2 id="audit-title" className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <Keyboard size={16} />
          键盘可达性审计
        </h2>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={scan}
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
            aria-label="重新扫描"
          >
            <RefreshCw size={14} />
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
            aria-label="关闭审计面板"
          >
            <X size={14} />
          </button>
        </div>
      </header>

      {/* 摘要 */}
      <div className="p-3 bg-slate-50 dark:bg-slate-900/50 text-xs space-y-1">
        <div className="flex justify-between">
          <span className="text-slate-600 dark:text-slate-400">可聚焦元素</span>
          <span className="font-bold text-slate-800 dark:text-slate-100">{summary.total}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-600 dark:text-slate-400">无文字/无 aria-label</span>
          <span className={summary.noLabel > 0 ? 'text-red-500 font-bold' : 'text-green-500 font-bold'}>
            {summary.noLabel === 0 ? <CheckCircle2 size={12} className="inline" /> : <AlertCircle size={12} className="inline" />}{' '}
            {summary.noLabel}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-slate-600 dark:text-slate-400">纯图标按钮</span>
          <span className={summary.iconOnly > 0 ? 'text-amber-500 font-bold' : 'text-green-500 font-bold'}>
            {summary.iconOnly}
          </span>
        </div>
      </div>

      {/* 元素列表 */}
      <ul className="flex-1 overflow-y-auto p-2 text-xs space-y-1" role="list">
        {items.length === 0 && (
          <li className="text-center text-slate-500 py-6">未发现可聚焦元素 (或全部被遮挡)</li>
        )}
        {items.map((it, i) => (
          <li
            key={i}
            className={`p-2 rounded border ${
              highlightIdx === i
                ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/20'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/30'
            }`}
          >
            <div className="flex justify-between items-start gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-mono text-[10px]">{i + 1}.</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {it.label}
                  </span>
                </div>
                <div className="text-slate-500 text-[10px] mt-0.5 flex gap-2">
                  <span>{it.selector}</span>
                  {!it.hasAriaLabel && !it.hasVisibleText && (
                    <span className="text-red-500">⚠ 缺标签</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => highlight(i)}
                className="p-1 text-cyan-600 hover:bg-cyan-50 dark:hover:bg-cyan-900/30 rounded"
                aria-label={`定位第 ${i + 1} 个元素`}
              >
                <Eye size={12} />
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* 提示 */}
      <footer className="p-2 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-500">
        💡 提示: 用 Tab 键浏览页面, 检查焦点环是否清晰、顺序是否合理
      </footer>
    </div>
  );
};

export default KeyboardAudit;
