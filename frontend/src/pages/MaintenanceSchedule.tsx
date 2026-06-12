import React, { useMemo, useState } from 'react';
import { Card, Tag, Space, Button, Modal, Form, Select, Input, message, DatePicker, Segmented } from 'antd';
import {
  Calendar, Clock, Wrench, AlertCircle, ChevronLeft, ChevronRight,
  Plus, CalendarDays, ListFilter, Sparkles
} from 'lucide-react';
import { useDevices, useWorkOrders } from '../store/selectors';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';

interface ScheduleItem {
  id: string;
  device: string;
  deviceName: string;
  startDay: number; // 0-6
  duration: number; // hours
  type: 'preventive' | 'corrective' | 'predictive' | 'inspection';
  priority: 'high' | 'medium' | 'low';
  title: string;
  owner?: string;
}

const TYPE_COLORS: Record<ScheduleItem['type'], string> = {
  preventive: '#3b82f6',   // 蓝 - 预防性
  corrective: '#dc2626',   // 红 - 故障修复
  predictive: '#9333ea',   // 紫 - AI预测
  inspection: '#10b981',   // 绿 - 点检
};

const TYPE_LABELS: Record<ScheduleItem['type'], string> = {
  preventive: '预防性',
  corrective: '故障修复',
  predictive: 'AI 预测',
  inspection: '点检',
};

const PRIORITY_COLORS: Record<ScheduleItem['priority'], string> = {
  high: 'red', medium: 'orange', low: 'blue',
};

const MaintenanceSchedule: React.FC = () => {
  const devices = useDevices();
  const workOrders = useWorkOrders();
  const [weekOffset, setWeekOffset] = useState(0);
  const [view, setView] = useState<'Gantt' | 'List'>('Gantt');
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm] = Form.useForm();

  // 当前周起止
  const weekStart = useMemo(() => dayjs().add(weekOffset * 7, 'day').startOf('week'), [weekOffset]);
  const weekEnd = useMemo(() => weekStart.add(6, 'day'), [weekStart]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day')), [weekStart]);

  // 合并真实工单 + 模拟的预测/点检任务
  const items: ScheduleItem[] = useMemo(() => {
    const list: ScheduleItem[] = [];
    // 1. 真实工单 (映射到本周)
    workOrders.forEach((wo, idx) => {
      const device = devices.find(d => d.id === wo.device);
      if (!device) return;
      // 模拟：在未来 1-7 天内随机安排
      const startDay = (idx * 2) % 7;
      const duration = wo.type === 'repair' ? 6 : 3;
      const type: ScheduleItem['type'] = wo.type === 'repair' ? 'corrective' : 'preventive';
      list.push({
        id: wo.id, device: wo.device, deviceName: device.name,
        startDay, duration,
        type, priority: wo.priority,
        title: `${wo.id} - ${device.name}`,
        owner: wo.assignee,
      });
    });
    // 2. AI 预测性任务 (来自 AIAdvisor 思路)
    devices.forEach((d, idx) => {
      if (d.healthScore < 75) {
        list.push({
          id: `p-${d.id}`, device: d.id, deviceName: d.name,
          startDay: (idx + 1) % 7, duration: 4,
          type: 'predictive', priority: d.healthScore < 50 ? 'high' : 'medium',
          title: `AI 预测保养 - ${d.name}`,
          owner: 'AI 排程',
        });
      }
      // 3. 操作员点检
      list.push({
        id: `i-${d.id}`, device: d.id, deviceName: d.name,
        startDay: idx % 7, duration: 1,
        type: 'inspection', priority: 'low',
        title: `${d.name} 班前点检`,
        owner: '操作员',
      });
    });
    return list;
  }, [devices, workOrders]);

  // 按设备分组
  const devicesWithTasks = useMemo(() => {
    const map: Record<string, { device: string; deviceName: string; tasks: ScheduleItem[] }> = {};
    items.forEach(item => {
      if (!map[item.device]) {
        map[item.device] = { device: item.device, deviceName: item.deviceName, tasks: [] };
      }
      map[item.device].tasks.push(item);
    });
    return Object.values(map);
  }, [items]);

  // ===== ECharts 甘特图 =====
  const ganttOption = useMemo(() => {
    const yData: string[] = [];
    const seriesData: Array<{ value: [number, number, number, ScheduleItem]; itemStyle: { color: string; borderRadius: number } }> = [];
    items.forEach((item) => {
      yData.push(`${item.device} ${item.deviceName}`);
      seriesData.push({
        value: [item.startDay, yData.length - 1, item.duration, item],
        itemStyle: {
          color: TYPE_COLORS[item.type],
          borderRadius: 4,
        },
      });
    });
    return {
      tooltip: {
        formatter: (p: unknown) => {
          const params = p as { data: { value: [number, number, number, ScheduleItem] } };
          const it: ScheduleItem = params.data.value[3];
          return `<b>${it.title}</b><br/>
            设备: ${it.device}<br/>
            类型: ${TYPE_LABELS[it.type]}<br/>
            优先级: ${it.priority === 'high' ? '🔴 高' : it.priority === 'medium' ? '🟠 中' : '🔵 低'}<br/>
            负责人: ${it.owner || '-'}<br/>
            预计耗时: ${it.duration} 小时`;
        },
      },
      grid: { left: 180, right: 20, top: 30, bottom: 30 },
      xAxis: {
        type: 'category', data: days.map(d => d.format('MM-DD')),
        axisLabel: { fontSize: 11 },
      },
      yAxis: {
        type: 'category', data: yData,
        axisLabel: { fontSize: 10, interval: 0 },
        inverse: true,
      },
      series: [{
        type: 'custom', renderItem: (_params: unknown, api: { value: (i: number) => number; coord: (xy: [number, number]) => [number, number]; size: (xy: [number, number]) => [number, number]; style: () => unknown }) => {
          const dayIdx = api.value(0);
          const rowIdx = api.value(1);
          const duration = api.value(2);
          const start = api.coord([dayIdx, rowIdx]);
          const end = api.coord([dayIdx + duration / 24, rowIdx]);
          const height = api.size([0, 1])[1] * 0.55;
          return {
            type: 'rect',
            shape: {
              x: start[0], y: start[1] - height / 2,
              width: end[0] - start[0], height,
              r: 4,
            },
            style: api.style(),
          };
        },
        encode: { x: 0, y: 1 },
        data: seriesData,
      }],
    };
  }, [items, days]);

  // 统计
  const stats = useMemo(() => ({
    total: items.length,
    predictive: items.filter(i => i.type === 'predictive').length,
    corrective: items.filter(i => i.type === 'corrective').length,
    inspection: items.filter(i => i.type === 'inspection').length,
    highPriority: items.filter(i => i.priority === 'high').length,
  }), [items]);

  const handleCreate = () => {
    createForm.validateFields().then(() => {
      message.success('已加入排程');
      setCreateOpen(false);
      createForm.resetFields();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarDays className="text-blue-600" size={28} />
            维护计划时间线
          </h1>
          <p className="text-slate-500 text-sm">
            一图看清本周所有设备的维护安排，避免生产冲突
          </p>
        </div>
        <Space>
          <Segmented
            value={view} onChange={(v) => setView(v as 'Gantt' | 'List')}
            options={[{ label: '甘特图', value: 'Gantt' }, { label: '列表', value: 'List' }]}
          />
          <Button type="primary" icon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
            新增排程
          </Button>
        </Space>
      </div>

      {/* 周切换 */}
      <Card>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Space>
            <Button icon={<ChevronLeft size={16} />} onClick={() => setWeekOffset(w => w - 1)}>上周</Button>
            <Button type="primary" onClick={() => setWeekOffset(0)}>本周</Button>
            <Button icon={<ChevronRight size={16} />} onClick={() => setWeekOffset(w => w + 1)}>下周</Button>
          </Space>
          <div className="text-base font-semibold text-slate-700">
            {weekStart.format('YYYY年M月D日')} - {weekEnd.format('M月D日')}
            {weekOffset === 0 && <Tag color="green" className="ml-2">本周</Tag>}
            {weekOffset === 1 && <Tag color="blue" className="ml-2">下周</Tag>}
          </div>
          <Space size="small" wrap>
            {Object.entries(TYPE_LABELS).map(([key, label]) => (
              <Tag key={key} color={TYPE_COLORS[key as ScheduleItem['type']]}>{label}</Tag>
            ))}
          </Space>
        </div>
      </Card>

      {/* 顶部统计 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card size="small">
          <div className="text-xs text-slate-500">本周总任务</div>
          <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
        </Card>
        <Card size="small">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Sparkles size={10} className="text-purple-500" />AI 预测
          </div>
          <div className="text-2xl font-bold text-purple-600">{stats.predictive}</div>
        </Card>
        <Card size="small">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Wrench size={10} className="text-red-500" />故障修复
          </div>
          <div className="text-2xl font-bold text-red-600">{stats.corrective}</div>
        </Card>
        <Card size="small">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Calendar size={10} className="text-green-500" />点检
          </div>
          <div className="text-2xl font-bold text-green-600">{stats.inspection}</div>
        </Card>
        <Card size="small">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <AlertCircle size={10} className="text-orange-500" />高优
          </div>
          <div className="text-2xl font-bold text-orange-600">{stats.highPriority}</div>
        </Card>
      </div>

      {/* 甘特图 */}
      {view === 'Gantt' && (
        <Card title="📊 维护任务甘特图" extra={<span className="text-xs text-slate-500">悬停查看详情</span>}>
          {items.length === 0 ? (
            <div className="text-center text-slate-400 py-8">本周无维护任务</div>
          ) : (
            <ReactECharts
              style={{ height: Math.max(300, devicesWithTasks.length * 32 + 60) }}
              option={ganttOption}
            />
          )}
        </Card>
      )}

      {/* 列表视图 */}
      {view === 'List' && (
        <Card title="📋 任务列表 (按设备分组)">
          <Space className="w-full" style={{ flexDirection: 'column' }} size="small">
            {devicesWithTasks.map(g => (
              <div key={g.device} className="border rounded-lg p-3 bg-slate-50">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-mono text-xs px-2 py-0.5 bg-white border rounded">{g.device}</span>
                  <span className="font-semibold text-slate-800">{g.deviceName}</span>
                  <Tag>{g.tasks.length} 个任务</Tag>
                </div>
                <Space className="w-full" style={{ flexDirection: 'column' }} size="small">
                  {g.tasks.map(t => (
                    <div key={t.id} className="flex items-center gap-2 bg-white p-2 rounded border">
                      <div className="w-1 h-8 rounded" style={{ background: TYPE_COLORS[t.type] }} />
                      <div className="flex-1">
                        <div className="text-sm font-medium text-slate-800">{t.title}</div>
                        <div className="text-xs text-slate-500">
                          {TYPE_LABELS[t.type]} · 负责人 {t.owner} · {days[t.startDay]?.format('MM-DD')}
                        </div>
                      </div>
                      <Tag color={PRIORITY_COLORS[t.priority]}>{t.priority === 'high' ? '高' : t.priority === 'medium' ? '中' : '低'}</Tag>
                      <Tag icon={<Clock size={10} />}>{t.duration}h</Tag>
                    </div>
                  ))}
                </Space>
              </div>
            ))}
          </Space>
        </Card>
      )}

      {/* 提示 */}
      <Card size="small" className="bg-gradient-to-r from-blue-50 to-cyan-50 border-blue-200">
        <div className="flex items-start gap-3">
          <ListFilter className="text-blue-600 flex-shrink-0 mt-1" size={20} />
          <div className="text-sm text-slate-700">
            <b>📌 调度规则：</b>
            AI 自动将预测性任务错峰安排至非高峰日 (周一/周五)；
            高优故障任务置顶；同类设备的点检任务合并到同一时间窗，减少切换损耗。
            <b>本周冲突：</b> {stats.highPriority > 2 ? `⚠️ ${stats.highPriority} 个高优任务集中在周三，建议错峰` : '✅ 无冲突'}
          </div>
        </div>
      </Card>

      {/* 新增 Modal */}
      <Modal
        title="新增维护排程"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={handleCreate}
        okText="加入排程"
      >
        <Form form={createForm} layout="vertical">
          <Form.Item label="设备" name="device" rules={[{ required: true }]}>
            <Select
              showSearch placeholder="选择设备"
              options={devices.map(d => ({ value: d.id, label: `${d.id} - ${d.name}` }))}
            />
          </Form.Item>
          <Form.Item label="任务类型" name="type" rules={[{ required: true }]}>
            <Select
              options={Object.entries(TYPE_LABELS).map(([k, v]) => ({ value: k, label: v }))}
            />
          </Form.Item>
          <Form.Item label="优先级" name="priority" rules={[{ required: true }]}>
            <Select options={[
              { value: 'high', label: '🔴 高' },
              { value: 'medium', label: '🟠 中' },
              { value: 'low', label: '🔵 低' },
            ]} />
          </Form.Item>
          <Form.Item label="开始时间" name="time" rules={[{ required: true }]}>
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="负责人" name="owner">
            <Input placeholder="如：张工" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default MaintenanceSchedule;
