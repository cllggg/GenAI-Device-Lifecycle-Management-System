/**
 * 协同工单面板 (P4-2)
 *  - 活动流 Timeline (评论 / @提醒 / 进度 / 附件 / 系统)
 *  - 进度条可视化
 *  - 评论输入 + @mention 智能提示
 *  - 一键调整进度
 */
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Avatar, Input, Button, Tag, Tooltip, Progress, Badge, message } from 'antd';
import { Send, AtSign, Paperclip, Camera, Image as ImageIcon, Settings2, Sparkles } from 'lucide-react';
import type { WorkOrder, WorkOrderActivity } from '../types';
import { useStore } from '../store/selectors';
import { useCurrentUser } from '../hooks/useAuth';

interface Props {
  workOrder: WorkOrder;
  /** 是否显示标题头部 (一般在详情页内部用 false) */
  embedded?: boolean;
}

const TYPE_META: Record<WorkOrderActivity['type'], { color: string; label: string; icon: React.ReactNode }> = {
  comment: { color: 'blue', label: '评论', icon: <Send size={12} /> },
  mention: { color: 'orange', label: '@提醒', icon: <AtSign size={12} /> },
  status: { color: 'gold', label: '状态', icon: <Settings2 size={12} /> },
  progress: { color: 'cyan', label: '进度', icon: <Sparkles size={12} /> },
  attachment: { color: 'purple', label: '附件', icon: <Paperclip size={12} /> },
  system: { color: 'gray', label: '系统', icon: <Settings2 size={12} /> },
};

const COMMENT_PLACEHOLDER = '输入评论...  使用 @ 提及同事 (例如 @王厂长)';
const MENTION_REGEX = /@([\u4e00-\u9fa5\w]{1,20})/g;

const renderContentWithMentions = (content: string) => {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  const re = new RegExp(MENTION_REGEX.source, 'g');
  while ((m = re.exec(content)) !== null) {
    if (m.index > last) parts.push(content.slice(last, m.index));
    parts.push(
      <span key={`m-${m.index}`} className="text-orange-600 font-semibold bg-orange-50 px-1 rounded">
        @{m[1]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < content.length) parts.push(content.slice(last));
  return parts;
};

const CollaborationPanel: React.FC<Props> = ({ workOrder, embedded }) => {
  const auth = useCurrentUser();
  const api = useStore();
  // 防御: workOrder.activities 可能为 undefined, 用 useState 一次性兜底 (避免 deps 表达式)
  const [activities] = useState(() => workOrder.activities || []);
  const [draft, setDraft] = useState('');
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [progress, setProgress] = useState<number>(
    activities.filter(a => a.type === 'progress' && typeof a.progress === 'number').slice(-1)[0]?.progress ?? 0,
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const candidates = useMemo(() => ['张工', '李工', '王工', '王厂长', '调度员', '安全员'], []);

  // 同步最新进度 (本地缓冲与服务端活动协同: 活动更新覆盖本地, 本地编辑后保留)
  const lastProgressValue = useMemo(
    () => {
      const last = activities.filter(a => a.type === 'progress' && typeof a.progress === 'number').slice(-1)[0];
      return last?.progress;
    },
    [activities]
  );
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: 服务端活动为权威源, 覆盖本地输入
    if (lastProgressValue !== undefined) setProgress(lastProgressValue);
  }, [lastProgressValue]);

  const handleSend = () => {
    if (!draft.trim()) return;
    const mentioned = (draft.match(MENTION_REGEX) || []).map(s => s.slice(1));
    api.appendWorkOrderActivity(workOrder.id, {
      actor: auth?.username || '我',
      type: mentioned.length > 0 ? 'mention' : 'comment',
      content: draft,
      mentionedTo: mentioned.length > 0 ? mentioned : undefined,
    });
    setDraft('');
    setShowMentionPicker(false);
    if (mentioned.length > 0) {
      message.success(`已 @ 提醒 ${mentioned.join('、')}`);
    }
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    api.appendWorkOrderActivity(workOrder.id, {
      actor: auth?.username || '我',
      type: 'attachment',
      content: '上传附件',
      attachment: { name: f.name, size: `${(f.size / 1024).toFixed(0)} KB` },
    });
    e.target.value = '';
  };

  const handleProgressChange = (val: number) => {
    setProgress(val);
  };

  const commitProgress = () => {
    if (progress < 0 || progress > 100) return;
    api.setWorkOrderProgress(workOrder.id, progress, auth?.username || '我');
    message.success(`进度已更新为 ${progress}%`);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl flex flex-col h-full overflow-hidden">
      {!embedded && (
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-primary" />
            <span className="font-semibold text-slate-800">协作动态</span>
            <Badge count={activities.length} showZero color="#6366f1" />
          </div>
          <span className="text-xs text-slate-500">实时同步 · 多端可见</span>
        </div>
      )}

      {/* 进度条 */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-600">当前进度</span>
          <span className="text-xs text-slate-500">{progress}%</span>
        </div>
        <Progress
          percent={progress}
          strokeColor={{ '0%': '#6366f1', '100%': '#10b981' }}
          trailColor="#e2e8f0"
          size="small"
          showInfo={false}
        />
        <div className="flex items-center gap-2 mt-2">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => handleProgressChange(Number(e.target.value))}
            className="flex-1 accent-indigo-600"
          />
          <Button size="small" type="primary" onClick={commitProgress}>更新</Button>
        </div>
      </div>

      {/* 活动流 */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {activities.length === 0 ? (
          <div className="text-center text-sm text-slate-400 py-12">暂无协作动态,在下方留言开启协作 👋</div>
        ) : (
          [...activities].reverse().map(act => <ActivityItem key={act.id} act={act} />)
        )}
      </div>

      {/* 输入区 */}
      <div className="border-t border-slate-200 p-3 bg-white">
        <div className="flex items-start gap-2">
          <Avatar size={32} style={{ background: '#6366f1', flexShrink: 0 }}>
            {(auth?.username || '我')[0]}
          </Avatar>
          <div className="flex-1">
            <Input.TextArea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setShowMentionPicker(e.target.value.includes('@'));
              }}
              placeholder={COMMENT_PLACEHOLDER}
              autoSize={{ minRows: 2, maxRows: 4 }}
              className="!rounded-lg"
              onPressEnter={(e) => {
                if (!e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            {showMentionPicker && (
              <div className="mt-1 bg-orange-50 border border-orange-200 rounded-md p-2 text-xs">
                <div className="text-orange-700 mb-1 font-semibold">@ 提及 (点击插入)</div>
                <div className="flex flex-wrap gap-1">
                  {candidates.map(c => (
                    <Tag
                      key={c}
                      color="orange"
                      className="cursor-pointer"
                      onClick={() => {
                        setDraft(d => `${d}@${c} `);
                      }}
                    >
                      @{c}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
            <div className="flex items-center justify-between mt-2">
              <div className="flex items-center gap-1 text-slate-500">
                <Tooltip title="@ 提及"><Button size="small" type="text" icon={<AtSign size={14} />} onClick={() => setDraft(d => `${d}@`)} /></Tooltip>
                <Tooltip title="附件"><Button size="small" type="text" icon={<Paperclip size={14} />} onClick={() => fileRef.current?.click()} /></Tooltip>
                <Tooltip title="拍照"><Button size="small" type="text" icon={<Camera size={14} />} onClick={() => fileRef.current?.click()} /></Tooltip>
                <Tooltip title="现场图"><Button size="small" type="text" icon={<ImageIcon size={14} />} onClick={() => fileRef.current?.click()} /></Tooltip>
                <input ref={fileRef} type="file" hidden onChange={handleFileAttach} />
              </div>
              <Button type="primary" size="small" icon={<Send size={14} />} onClick={handleSend} disabled={!draft.trim()}>
                发送
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ActivityItem: React.FC<{ act: WorkOrderActivity }> = ({ act }) => {
  const meta = TYPE_META[act.type];
  return (
    <div className="flex gap-3 group">
      <Avatar size={32} style={{ background: '#e2e8f0', color: '#475569', flexShrink: 0 }}>
        {act.actor[0]}
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-sm font-semibold text-slate-800">{act.actor}</span>
          <Tag color={meta.color} className="!text-[10px] !leading-tight !py-0 !px-1.5 !m-0">
            {meta.icon} <span className="ml-0.5">{meta.label}</span>
          </Tag>
          <span className="text-[10px] text-slate-400 ml-auto">
            {new Date(act.time).toLocaleString('zh-CN', { hour12: false })}
          </span>
        </div>
        <div className="text-sm text-slate-700 leading-relaxed bg-slate-50 px-3 py-2 rounded-lg rounded-tl-none">
          {act.type === 'progress' && typeof act.progress === 'number' ? (
            <div>
              <div className="text-slate-600 mb-1">{act.content}</div>
              <Progress percent={act.progress} size="small" strokeColor="#06b6d4" />
            </div>
          ) : act.type === 'attachment' && act.attachment ? (
            <div className="flex items-center gap-2 text-slate-600">
              <Paperclip size={14} className="text-purple-500" />
              <span className="text-slate-800">{act.attachment.name}</span>
              <span className="text-xs text-slate-400">({act.attachment.size})</span>
            </div>
          ) : (
            renderContentWithMentions(act.content)
          )}
        </div>
      </div>
    </div>
  );
};

export default CollaborationPanel;
