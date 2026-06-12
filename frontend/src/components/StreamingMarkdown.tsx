/**
 * 统一的流式 Markdown 渲染组件 (P0-4 统一)
 * 替代散落在多页的: setInterval+substring + 简单 split 渲染
 * 用法:
 *   <StreamingMarkdown source={report} speed={15} onDone={() => ...} />
 *   - 内部走 useStreamingText Hook
 *   - 渲染支持 #/##/### 标题, - 列表, **粗体**, `行内代码`, > 引用, [链接](#) 锚点
 *   - 支持点击 [查看原始波形] 之类的锚点跳转
 */
import React, { useMemo } from 'react';
import clsx from 'clsx';
import { useStreamingText } from '../hooks/useStreamingText';

export interface StreamingMarkdownProps {
  source: string;
  speed?: number;
  /** 是否显示打字光标 (默认仅在 streaming 时显示) */
  showCursor?: boolean;
  /** 自定义锚点点击回调, 接受 (text) => void */
  onAnchorClick?: (text: string) => void;
  /** 流式结束回调 */
  onDone?: () => void;
  /** 自定义根容器 class */
  className?: string;
  /** 渲染粒度, 默认 1 字符 */
  chunkSize?: number;
  /** 显示 "快进" 按钮 */
  showSkip?: boolean;
}

const StreamingMarkdown: React.FC<StreamingMarkdownProps> = ({
  source,
  speed = 18,
  showCursor = true,
  onAnchorClick,
  onDone,
  className,
  chunkSize = 1,
  showSkip = false,
}) => {
  const { text, isStreaming, done, skip } = useStreamingText(source, { speed, chunkSize });

  React.useEffect(() => {
    if (done && onDone) onDone();
  }, [done, onDone]);

  // 解析 markdown 为 React 节点
  const nodes = useMemo(() => parseMarkdown(text, onAnchorClick), [text, onAnchorClick]);

  return (
    <div className={clsx('streaming-markdown relative', className)}>
      <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed">
        {nodes}
      </div>
      {showCursor && isStreaming && (
        <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary animate-pulse rounded-sm" />
      )}
      {showSkip && isStreaming && (
        <button
          onClick={skip}
          className="ml-2 text-[11px] text-slate-400 hover:text-primary transition-colors"
          title="跳过动画"
        >
          跳过 ⏭
        </button>
      )}
    </div>
  );
};

/* ============== 轻量 Markdown 解析器 (避免引入额外依赖) ============== */
function parseMarkdown(src: string, onAnchorClick?: (text: string) => void): React.ReactNode[] {
  if (!src) return [];
  const lines = src.split('\n');
  const out: React.ReactNode[] = [];
  let listBuf: React.ReactNode[] = [];
  let key = 0;
  const flushList = () => {
    if (listBuf.length) {
      out.push(
        <ul key={`ul-${key++}`} className="list-disc pl-5 my-2 space-y-1">
          {listBuf}
        </ul>
      );
      listBuf = [];
    }
  };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) {
      flushList();
      out.push(<div key={`sp-${key++}`} className="h-2" />);
      continue;
    }
    if (line.startsWith('### ')) {
      flushList();
      out.push(<h3 key={`h3-${key++}`} className="text-sm font-semibold text-slate-700 mt-3 mb-1">{inlineMd(line.slice(4), onAnchorClick)}</h3>);
    } else if (line.startsWith('## ')) {
      flushList();
      out.push(<h2 key={`h2-${key++}`} className="text-base font-semibold text-slate-800 mt-3 mb-1.5 pb-1 border-b border-slate-200">{inlineMd(line.slice(3), onAnchorClick)}</h2>);
    } else if (line.startsWith('# ')) {
      flushList();
      out.push(<h1 key={`h1-${key++}`} className="text-lg font-bold text-slate-800 mt-2 mb-2">{inlineMd(line.slice(2), onAnchorClick)}</h1>);
    } else if (line.startsWith('> ')) {
      flushList();
      out.push(
        <blockquote key={`q-${key++}`} className="border-l-4 border-primary/40 bg-primary/5 pl-3 pr-2 py-1.5 my-1.5 text-slate-600 rounded-r">
          {inlineMd(line.slice(2), onAnchorClick)}
        </blockquote>
      );
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const txt = line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '');
      listBuf.push(<li key={`li-${key++}`}>{inlineMd(txt, onAnchorClick)}</li>);
    } else {
      flushList();
      out.push(<p key={`p-${key++}`} className="my-1.5 text-slate-700">{inlineMd(line, onAnchorClick)}</p>);
    }
  }
  flushList();
  return out;
}

function inlineMd(text: string, onAnchorClick?: (t: string) => void): React.ReactNode {
  if (!text) return null;
  // 拆分: 锚点 [text](#id) / [查看xxx] | **粗体** | `行内代码`
  const tokens: { type: 'text' | 'bold' | 'code' | 'anchor'; value: string; href?: string }[] = [];
  const re = /(\[查看[^\]]+?\])|(\[[^\]]+\]\(#[^)]+\))|(\*\*[^*]+\*\*)|(`[^`]+`)/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIdx) tokens.push({ type: 'text', value: text.slice(lastIdx, m.index) });
    const v = m[0];
    if (m[1]) tokens.push({ type: 'anchor', value: v });
    else if (m[2]) {
      const tm = /\[([^\]]+)\]\((#[^)]+)\)/.exec(v);
      if (tm) tokens.push({ type: 'anchor', value: tm[1], href: tm[2] });
      else tokens.push({ type: 'text', value: v });
    } else if (m[3]) tokens.push({ type: 'bold', value: v.slice(2, -2) });
    else if (m[4]) tokens.push({ type: 'code', value: v.slice(1, -1) });
    lastIdx = m.index + v.length;
  }
  if (lastIdx < text.length) tokens.push({ type: 'text', value: text.slice(lastIdx) });

  return tokens.map((t, i) => {
    if (t.type === 'bold') return <strong key={i} className="font-semibold text-slate-800">{t.value}</strong>;
    if (t.type === 'code') return <code key={i} className="px-1 py-0.5 mx-0.5 bg-slate-100 text-pink-600 rounded text-[12px] font-mono">{t.value}</code>;
    if (t.type === 'anchor') {
      return (
        <span
          key={i}
          data-anchor-href={t.href}
          onClick={() => onAnchorClick?.(t.value)}
          className="text-primary hover:underline cursor-pointer inline-flex items-center gap-0.5 font-medium"
        >
          {t.value}
        </span>
      );
    }
    return <React.Fragment key={i}>{t.value}</React.Fragment>;
  });
}

export default StreamingMarkdown;
