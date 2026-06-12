import React, { useState, useMemo } from 'react';
import { Card, Checkbox, Button, Tag, Modal, Space, Progress, message, Tooltip, Statistic, Timeline, Badge } from 'antd';
import {
  CheckSquare, Camera, Mic, Clock, Package,
  AlertCircle, CheckCircle2, Send, Wrench, History
} from 'lucide-react';
import { useStore, useWorkOrders } from '../store/selectors';
import { useCurrentUser } from '../hooks/useAuth';
import { useResponsive } from '../hooks/useResponsive';
import EmptyState from '../components/common/EmptyState';

interface InspectionItem {
  id: string;
  category: '巡检' | '点检' | '润滑' | '清洁' | '安全';
  device: string;
  task: string;
  /** 拍照证据 */
  photo?: string;
  /** 语音备注 */
  voiceNote?: string;
  /** 文字备注 */
  note?: string;
  done: boolean;
  /** 异常 → 自动触发工单 */
  abnormal: boolean;
  estimatedMin: number;
}

const SEED_INSPECTIONS: InspectionItem[] = [
  { id: '1', category: '巡检', device: 'CNC-001', task: '检查主轴电机外壳温度', done: false, abnormal: false, estimatedMin: 2 },
  { id: '2', category: '巡检', device: 'CNC-001', task: '听主轴运转声音，识别异响', done: false, abnormal: false, estimatedMin: 2 },
  { id: '3', category: '点检', device: 'CNC-001', task: '检查液压油位 (视镜 1/2 - 2/3)', done: false, abnormal: false, estimatedMin: 1 },
  { id: '4', category: '点检', device: 'CNC-001', task: '检查冷却液浓度 (折光仪 ≥ 8%)', done: false, abnormal: false, estimatedMin: 1 },
  { id: '5', category: '润滑', device: 'CNC-001', task: 'X/Y/Z 导轨润滑检查 (油脂枪)', done: false, abnormal: false, estimatedMin: 3 },
  { id: '6', category: '安全', device: 'CNC-001', task: '急停按钮测试 (按下后回路断开)', done: false, abnormal: false, estimatedMin: 1 },
  { id: '7', category: '清洁', device: 'CNC-001', task: '清理机台铁屑与油污', done: false, abnormal: false, estimatedMin: 5 },
  { id: '8', category: '巡检', device: 'ROBOT-A', task: '6 轴减速机温度检测', done: false, abnormal: false, estimatedMin: 2 },
  { id: '9', category: '点检', device: 'ROBOT-A', task: '电池电量 (手持示教器)', done: false, abnormal: false, estimatedMin: 1 },
  { id: '10', category: '安全', device: 'ROBOT-A', task: '防护围栏光幕测试', done: false, abnormal: false, estimatedMin: 2 },
];

const CATEGORY_COLORS: Record<InspectionItem['category'], string> = {
  巡检: 'blue', 点检: 'cyan', 润滑: 'purple', 清洁: 'green', 安全: 'red',
};

const OperatorInspection: React.FC = () => {
  const auth = useCurrentUser();
  const { isMobile, isTouch } = useResponsive();
  const touchMode = isMobile || isTouch;
  const { addWorkOrder } = useStore();
  const allWorkOrders = useWorkOrders();
  const [items, setItems] = useState<InspectionItem[]>(SEED_INSPECTIONS);
  const [activeItem, setActiveItem] = useState<InspectionItem | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [submittedToday, setSubmittedToday] = useState<{ time: string; count: number; abnormal: number } | null>(null);

  const doneCount = items.filter(i => i.done).length;
  const abnormalCount = items.filter(i => i.abnormal).length;
  const progressPercent = Math.round(doneCount / items.length * 100);

  // 按设备分组的进行中工单 (联动)
  const relatedWorkOrders = useMemo(() => {
    const devices = new Set(items.map(i => i.device));
    return allWorkOrders.filter(
      w => devices.has(w.device.split(' ')[0]) && ['pending', 'assigned', 'in_progress', 'verified'].includes(w.status),
    );
  }, [allWorkOrders, items]);

  const toggleDone = (id: string) => {
    setItems(prev => prev.map(i => i.id === id ? { ...i, done: !i.done } : i));
  };

  const toggleAbnormal = (id: string) => {
    setItems(prev => prev.map(i => {
      if (i.id === id) {
        const newAbnormal = !i.abnormal;
        if (newAbnormal) message.warning('已标记异常，提交后系统将自动创建维修工单');
        return { ...i, abnormal: newAbnormal };
      }
      return i;
    }));
  };

  // 模拟拍照
  const handlePhoto = () => {
    if (!activeItem) return;
    // 生成一个"模拟照片" - data URL
    const mockPhotoDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" width="200" height="150">
        <rect width="200" height="150" fill="#1e293b"/>
        <circle cx="100" cy="60" r="25" fill="#94a3b8"/>
        <rect x="60" y="100" width="80" height="40" fill="#475569"/>
        <text x="100" y="135" text-anchor="middle" fill="white" font-size="10">${activeItem.device} - ${new Date().toLocaleTimeString('zh-CN')}</text>
        <text x="100" y="148" text-anchor="middle" fill="#94a3b8" font-size="8">[模拟照片证据]</text>
      </svg>`
    )}`;
    setItems(prev => prev.map(i => i.id === activeItem.id ? { ...i, photo: mockPhotoDataUrl } : i));
    setPhotoModalOpen(false);
    message.success('📷 照片已记录为证据');
  };

  // 模拟语音
  const handleVoice = () => {
    if (!activeItem) return;
    // 模拟语音备注文本
    const mockVoice = `语音备注 (${new Date().toLocaleTimeString('zh-CN')})：${activeItem.task}已检查，运行正常，振动平稳，无异响。`;
    setItems(prev => prev.map(i => i.id === activeItem.id ? { ...i, voiceNote: mockVoice } : i));
    setVoiceModalOpen(false);
    message.success('🎤 语音已转写为备注');
  };

  const handleSubmit = () => {
    const doSubmit = () => {
      const now = new Date();
      const nowStr = now.toISOString().replace('T', ' ').slice(0, 16);
      // 1) 为每个异常项创建工单
      const abnormalItems = items.filter(i => i.abnormal);
      abnormalItems.forEach(item => {
        addWorkOrder({
          device: item.device,
          type: 'repair',
          priority: item.category === '安全' ? 'high' : 'medium',
          status: 'pending',
          creator: auth?.name || '当前用户',
          assignee: '待指派',
          description: `点检发现异常: ${item.task}${item.note ? `\n备注: ${item.note}` : ''}${item.voiceNote ? `\n语音: ${item.voiceNote}` : ''}${item.photo ? '\n[现场照片已上传]' : ''}`,
        });
      });
      // 2) 全部完成时也生成一张"巡检记录"工单 (低优先级，已验收关闭)
      if (abnormalItems.length === 0) {
        addWorkOrder({
          device: items[0]?.device || '通用',
          type: 'inspection',
          priority: 'low',
          status: 'closed',
          creator: auth?.name || '当前用户',
          assignee: auth?.name || '当前用户',
          description: `日常点检完成 (${items.length} 项全部通过)`,
          resolution: '日常点检全部通过，设备状态正常。',
          verifier: auth?.name || '当前用户',
          verificationNote: '点检报告已自动归档',
        });
      }
      message.success(`✅ 点检报告已提交，共 ${items.length} 项`);
      if (abnormalItems.length > 0) {
        message.warning(`已自动创建 ${abnormalItems.length} 张维修工单，可在「工单管理」中查看`, 4);
      }
      setSubmittedToday({ time: nowStr, count: items.length, abnormal: abnormalItems.length });
    };

    if (doneCount < items.length) {
      Modal.confirm({
        title: '部分项目未完成',
        content: `已完成 ${doneCount}/${items.length} 项，${abnormalCount} 项标记异常。是否仍要提交？`,
        okText: '继续提交',
        cancelText: '继续检查',
        onOk: doSubmit,
      });
    } else {
      doSubmit();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">今日点检任务</h1>
          <p className="text-slate-500 text-sm">
            {auth ? `${auth.name} - 班前点检 (${new Date().toLocaleDateString('zh-CN')})` : '班前点检'}
          </p>
        </div>
        <Button type="primary" size={touchMode ? 'large' : 'large'} icon={<Send size={16} />} onClick={handleSubmit} block={touchMode}>
          提交点检报告
        </Button>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <Statistic
            title="总任务"
            value={items.length}
            suffix="项"
            prefix={<CheckSquare size={20} className="text-slate-500" />}
          />
        </Card>
        <Card>
          <Statistic
            title="已完成"
            value={doneCount}
            suffix={`/ ${items.length}`}
            valueStyle={{ color: doneCount === items.length ? '#16a34a' : '#2563eb' }}
            prefix={<CheckCircle2 size={20} className="text-blue-500" />}
          />
        </Card>
        <Card>
          <Statistic
            title="标记异常"
            value={abnormalCount}
            suffix="项"
            valueStyle={{ color: abnormalCount > 0 ? '#dc2626' : '#94a3b8' }}
            prefix={<AlertCircle size={20} className="text-red-500" />}
          />
        </Card>
        <Card>
          <Statistic
            title="预计耗时"
            value={items.reduce((s, i) => s + i.estimatedMin, 0)}
            suffix="分钟"
            prefix={<Clock size={20} className="text-purple-500" />}
          />
        </Card>
      </div>

      {/* 进度条 */}
      <Card>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-slate-700">完成进度</span>
          <span className="text-sm text-slate-500">{progressPercent}%</span>
        </div>
        <Progress
          percent={progressPercent}
          strokeColor={progressPercent === 100 ? '#22c55e' : '#3b82f6'}
          status={progressPercent === 100 ? 'success' : 'active'}
        />
      </Card>

      {/* 关联工单 + 提交记录 联动面板 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card
          title={<><Wrench size={16} className="inline mr-1" />关联工单 (实时联动)</>}
          extra={relatedWorkOrders.length > 0 && <Badge count={relatedWorkOrders.length} />}
        >
          {relatedWorkOrders.length > 0 ? (
            <div className="space-y-2 max-h-56 overflow-auto pr-1">
              {relatedWorkOrders.map(w => (
                <div key={w.id} className="p-2 border border-slate-200 rounded hover:border-blue-300 transition-colors">
                  <div className="flex items-center gap-2 mb-1">
                    <Tag color={w.priority === 'high' ? 'red' : w.priority === 'medium' ? 'orange' : 'blue'} className="!m-0">
                      {w.id}
                    </Tag>
                    <Tag className="!m-0">{w.status}</Tag>
                    <span className="text-xs text-slate-500">→ {w.assignee}</span>
                  </div>
                  <div className="text-sm text-slate-700 line-clamp-1">{w.description}</div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState description="当前设备无进行中的工单" />
          )}
        </Card>

        <Card title={<><History size={16} className="inline mr-1" />本次提交记录</>}>
          {submittedToday ? (
            <Timeline
              items={[
                { color: 'green', children: <span className="text-sm">点检报告已提交 ({submittedToday.count} 项)</span> },
                ...(submittedToday.abnormal > 0
                  ? [{ color: 'red', children: <span className="text-sm">已自动创建 <b>{submittedToday.abnormal}</b> 张维修工单</span> }]
                  : [{ color: 'blue', children: <span className="text-sm">全部通过，设备状态正常</span> }]),
                { color: 'gray', children: <span className="text-xs text-slate-500">提交时间: {submittedToday.time}</span> },
              ]}
            />
          ) : (
            <div className="text-center py-8 text-slate-400 text-sm">尚未提交本次点检</div>
          )}
        </Card>
      </div>

      {/* 点检列表 */}
      <Card title={<><Package size={16} className="inline mr-1" />点检任务清单 (按设备分组)</>}>
        {items.length === 0 ? (
          <EmptyState description="今日点检任务为空" />
        ) : (
          <Space className="w-full" style={{ flexDirection: 'column' }} size="small">
            {items.map(item => (
              <div
                key={item.id}
                className={`flex items-center gap-3 ${touchMode ? 'p-4' : 'p-3'} border rounded-lg transition-colors ${
                  item.done ? 'bg-green-50 border-green-200' :
                  item.abnormal ? 'bg-red-50 border-red-200' :
                  'bg-white border-slate-200 hover:border-blue-300'
                }`}
                onClick={(e) => {
                  // 移动端整行可点 → 拍照
                  if (touchMode && (e.target as HTMLElement).closest('button,.ant-checkbox,input')) return;
                  setActiveItem(item);
                  setPhotoModalOpen(true);
                }}
                style={touchMode ? { cursor: 'pointer' } : undefined}
              >
                <Checkbox
                  checked={item.done}
                  onChange={() => toggleDone(item.id)}
                  className="!mr-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Tag color={CATEGORY_COLORS[item.category]}>{item.category}</Tag>
                    <span className="text-xs text-slate-500 font-mono">{item.device}</span>
                    <span className={`text-sm ${item.done ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                      {item.task}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                    <span><Clock size={10} className="inline" /> {item.estimatedMin} 分钟</span>
                    {item.photo && <span className="text-blue-600">📷 已拍照</span>}
                    {item.voiceNote && <span className="text-purple-600">🎤 语音备注</span>}
                    {item.note && <span className="text-slate-600">📝 文字备注</span>}
                    {item.abnormal && <Tag color="red" className="!m-0">异常</Tag>}
                  </div>
                </div>
                <Space size="small" wrap={touchMode}>
                  <Tooltip title="拍照留证">
                    <Button
                      size={touchMode ? 'middle' : 'small'}
                      icon={<Camera size={touchMode ? 16 : 14} />}
                      onClick={() => { setActiveItem(item); setPhotoModalOpen(true); }}
                      type={item.photo ? 'primary' : 'default'}
                      ghost={!!item.photo}
                    >{touchMode && (item.photo ? '已拍' : '拍照')}</Button>
                  </Tooltip>
                  <Tooltip title="语音备注">
                    <Button
                      size={touchMode ? 'middle' : 'small'}
                      icon={<Mic size={touchMode ? 16 : 14} />}
                      onClick={() => { setActiveItem(item); setVoiceModalOpen(true); }}
                      type={item.voiceNote ? 'primary' : 'default'}
                      ghost={!!item.voiceNote}
                    >{touchMode && '语音'}</Button>
                  </Tooltip>
                  <Tooltip title="标记异常 → 自动派工">
                    <Button
                      size={touchMode ? 'middle' : 'small'}
                      icon={<AlertCircle size={touchMode ? 16 : 14} />}
                      onClick={() => toggleAbnormal(item.id)}
                      type={item.abnormal ? 'primary' : 'default'}
                      danger={!item.abnormal}
                    >{touchMode && (item.abnormal ? '已异常' : '异常')}</Button>
                  </Tooltip>
                </Space>
              </div>
            ))}
          </Space>
        )}
      </Card>

      {/* 拍照模态框 */}
      <Modal
        title={<><Camera size={16} className="inline mr-1" />拍照留证 - {activeItem?.device}</>}
        open={photoModalOpen}
        onCancel={() => setPhotoModalOpen(false)}
        onOk={handlePhoto}
        okText="📷 拍照"
        cancelText="取消"
      >
        <div className="py-4">
          <div className="bg-slate-900 rounded-lg aspect-video flex items-center justify-center text-slate-400 mb-3">
            <div className="text-center">
              <Camera size={48} className="mx-auto mb-2" />
              <div className="text-sm">点击"拍照"模拟现场采集</div>
              <div className="text-xs text-slate-500 mt-1">（演示环境：实际为摄像头调用）</div>
            </div>
          </div>
          <div className="text-sm text-slate-600">
            <b>检查项目：</b>{activeItem?.task}
          </div>
        </div>
      </Modal>

      {/* 语音模态框 */}
      <Modal
        title={<><Mic size={16} className="inline mr-1" />语音备注 - {activeItem?.device}</>}
        open={voiceModalOpen}
        onCancel={() => setVoiceModalOpen(false)}
        onOk={handleVoice}
        okText="🎤 录音"
        cancelText="取消"
      >
        <div className="py-4">
          <div className="bg-gradient-to-br from-purple-50 to-blue-50 border-2 border-purple-200 rounded-lg p-8 flex flex-col items-center text-purple-700 mb-3">
            <Mic size={48} className="mb-2 animate-pulse" />
            <div className="text-sm">点击"录音"模拟现场语音转写</div>
          </div>
          <div className="text-sm text-slate-600">
            <b>检查项目：</b>{activeItem?.task}
          </div>
          <div className="text-xs text-slate-400 mt-2">支持 ASR 自动转写为文字备注</div>
        </div>
      </Modal>
    </div>
  );
};

export default OperatorInspection;
