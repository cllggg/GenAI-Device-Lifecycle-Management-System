/**
 * P11-4 全局快捷键面板
 * - 按 ? (Shift+/) 唤起, ESC 关闭
 * - 展示所有快捷键分组, 帮助用户发现能力
 * - 自带模糊搜索框
 */
import { useEffect, useState, useMemo, useCallback } from 'react';
import { Modal, Input, Tag } from 'antd';
import { SearchOutlined, ThunderboltOutlined, MessageOutlined, RobotOutlined, EyeOutlined, SaveOutlined } from '@ant-design/icons';

interface ShortcutItem {
  keys: string[];
  desc: string;
  /** 可选, 在哪个页面生效 (留空 = 全局) */
  scope?: string;
  icon?: React.ReactNode;
}

interface ShortcutGroup {
  title: string;
  icon: React.ReactNode;
  items: ShortcutItem[];
}

const GROUPS: ShortcutGroup[] = [
  {
    title: '智脑 Copilot',
    icon: <RobotOutlined />,
    items: [
      { keys: ['⌘', 'K'], desc: '聚焦智脑输入框', scope: '全局', icon: <MessageOutlined /> },
      { keys: ['↑', '↓'], desc: '切换历史提问', scope: '智脑面板', icon: <MessageOutlined /> },
      { keys: ['Enter'], desc: '发送 / 重试', scope: '智脑面板' },
      { keys: ['Esc'], desc: '关闭智脑面板', scope: '智脑面板' },
      { keys: ['?'], desc: '打开本快捷键面板 (当前)', icon: <ThunderboltOutlined /> },
    ],
  },
  {
    title: '视图 / 调试',
    icon: <EyeOutlined />,
    items: [
      { keys: ['Shift', 'P'], desc: '切换性能监控浮窗 (PerfWatch)', scope: '全局' },
      { keys: ['Shift', 'D'], desc: '切换智脑调试面板 (CopilotDebug)', scope: '全局' },
      { keys: ['g', 'd'], desc: '跳到 Dashboard', scope: '全局' },
      { keys: ['g', 'w'], desc: '跳到 工单', scope: '全局' },
      { keys: ['g', 'a'], desc: '跳到 智脑', scope: '全局' },
      { keys: ['g', 's'], desc: '跳到 设置', scope: '全局' },
      { keys: ['t'], desc: '切换深色/浅色主题', scope: '全局' },
    ],
  },
  {
    title: '工单 / 表单',
    icon: <SaveOutlined />,
    items: [
      { keys: ['n'], desc: '创建工单 (在工单页)', scope: '工单页' },
      { keys: ['/'], desc: '聚焦搜索框', scope: '列表页' },
      { keys: ['⌘', 'Enter'], desc: '提交当前表单', scope: '弹窗/抽屉' },
    ],
  },
];

function isMac() {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
}

function formatKeys(keys: string[]): string {
  return keys
    .map((k) => {
      if (k === '⌘') return isMac() ? '⌘' : 'Ctrl';
      if (k === 'Shift') return isMac() ? '⇧' : 'Shift';
      if (k === 'Enter') return '↵';
      if (k === 'Esc') return 'Esc';
      return k;
    })
    .join(' + ');
}

interface Props {
  /** 受控开关 (可选) */
  open?: boolean;
  onClose?: () => void;
}

export function ShortcutPanel({ open: openProp, onClose }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleClose = useCallback(() => {
    setOpen(false);
    onClose?.();
  }, [onClose]);

  // ? 唤起, ESC 关闭
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Shift + / 触发 ? (大部分键盘)
      if (e.key === '?' && !isInputTarget(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        handleClose();
      }
      // 主题切换: t (非输入框)
      if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !e.altKey && !isInputTarget(e.target)) {
        e.preventDefault();
        const cur = document.documentElement.getAttribute('data-theme');
        const next = cur === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        // 写入 localStorage 让 App.tsx 重新拉取
        try {
          const raw = localStorage.getItem('genai-elm:state-v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.state?.settings) {
              parsed.state.settings.theme = next;
              localStorage.setItem('genai-elm:state-v1', JSON.stringify(parsed));
              // 触发 store 重读: 简单方式 - dispatch 一次 storage 事件
              window.dispatchEvent(new StorageEvent('storage', { key: 'genai-elm:state-v1' }));
            }
          }
        } catch { /* ignore */ }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  const isControlled = openProp !== undefined;
  const visible = isControlled ? !!openProp : open;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GROUPS;
    return GROUPS.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => i.desc.toLowerCase().includes(q) || i.keys.join('').toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <Modal
      open={visible}
      onCancel={handleClose}
      footer={null}
      width={640}
      title={
        <span className="flex items-center gap-2">
          <ThunderboltOutlined style={{ color: '#2563EB' }} /> 快捷键速查
          <Tag color="processing" className="ml-2">P11-4</Tag>
        </span>
      }
      destroyOnHidden
    >
      <Input
        autoFocus
        prefix={<SearchOutlined />}
        placeholder="搜索快捷键 (例如: 智脑, 主题, ⌘)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-4"
        allowClear
      />
      {filtered.length === 0 ? (
        <div className="text-center text-slate-400 py-8">没有匹配的快捷键</div>
      ) : (
        filtered.map((g) => (
          <div key={g.title} className="mb-4">
            <div className="flex items-center gap-2 text-slate-600 font-medium mb-2 text-sm">
              {g.icon} {g.title}
            </div>
            <div className="space-y-1.5">
              {g.items.map((it, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                >
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    {it.icon}
                    <span>{it.desc}</span>
                    {it.scope && (
                      <Tag className="ml-1" color="default" style={{ fontSize: 10, lineHeight: '14px' }}>
                        {it.scope}
                      </Tag>
                    )}
                  </div>
                  <kbd className="text-xs font-mono px-2 py-1 bg-slate-100 border border-slate-300 rounded text-slate-700 shadow-sm">
                    {formatKeys(it.keys)}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
      <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-400">
        提示: 任意输入框中输入 ? 不会触发面板, 仅在页面其他位置生效
      </div>
    </Modal>
  );
}

function isInputTarget(t: EventTarget | null): boolean {
  if (!t || !(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || t.isContentEditable;
}
