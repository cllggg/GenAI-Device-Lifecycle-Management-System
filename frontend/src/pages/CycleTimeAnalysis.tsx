import React, { useState, useEffect, useMemo } from 'react';
import { Card, Button, Statistic, Alert, Drawer, Timeline, Tag } from 'antd';
import { TrendingUp, TrendingDown, AlertTriangle, Sparkles, History, ChevronRight, Activity } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import { useStreamingText } from '../hooks/useStreamingText';
import StreamingMarkdown from '../components/StreamingMarkdown';
import { useDevices } from '../store/selectors';
import { useNavigate } from 'react-router-dom';

const CycleTimeAnalysis: React.FC = () => {
  const navigate = useNavigate();
  const devices = useDevices();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [aiReportSource, setAiReportSource] = useState('');
  const streaming = useStreamingText(aiReportSource, { speed: 20 });

  useEffect(() => {
    if (!isDrawerOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: 关闭抽屉时清空流式源
      setAiReportSource('');
    }
  }, [isDrawerOpen]);

  // 从真实设备数据派生
  const warningDevices = useMemo(() => devices.filter(d => d.status === 'warning' || d.status === 'stopped'), [devices]);
  const avgHealth = devices.length
    ? Math.round(devices.reduce((s, d) => s + d.healthScore, 0) / devices.length)
    : 0;

  // 预生成一段随机抖动 (useMemo 体内不能调用 Math.random)
  const [jitter] = useState<number[]>(() => Array.from({ length: 24 }, () => Math.random()));

  // 动态节拍数据：基于设备健康评分模拟
  const cycleTimeData = useMemo(() => {
    const base = 48 + Math.max(0, (100 - avgHealth) * 0.15);
    const hours = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];
    const target = 50;
    // 如果有告警设备，在某个时段插入异常值
    const anomalyHour = warningDevices.length > 0 ? 2 : -1; // 10:00
    return hours.map((h, i) => ({
      hour: h,
      actual: i === anomalyHour ? target + 15 + jitter[i] * 5 : base + (jitter[i] - 0.5) * 6,
      target,
    }));
  }, [avgHealth, warningDevices.length, jitter]);

  const option = {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: cycleTimeData.map(d => d.hour) },
    yAxis: { type: 'value', name: '秒 (s)' },
    series: [
      {
        name: '实际节拍',
        type: 'bar',
        data: cycleTimeData.map(d => +d.actual.toFixed(1)),
        itemStyle: {
          color: (params: { value: number }) => params.value > 60 ? '#F59E0B' : '#2563EB',
        },
      },
      {
        name: '目标值',
        type: 'line',
        data: cycleTimeData.map(d => d.target),
        itemStyle: { color: '#10B981' },
        lineStyle: { type: 'dashed' },
      },
    ],
  };

  const avgCycleTime = +(cycleTimeData.reduce((s, d) => s + d.actual, 0) / cycleTimeData.length).toFixed(1);
  const deviation = +((avgCycleTime - 50) / 50 * 100).toFixed(1);
  const oeeLoss = +(deviation * 1.8).toFixed(1);

  const handleShowAiReport = () => {
    setIsDrawerOpen(true);
    const worstDevice = [...devices].sort((a, b) => a.healthScore - b.healthScore)[0];
    const deviceName = worstDevice?.name ?? 'CNC-001';
    const deviceId = worstDevice?.id ?? 'CNC-001';
    setAiReportSource(`基于对 ${avgCycleTime > 55 ? '10:00' : '当前'} 时段节拍异常 (${avgCycleTime}s) 的深度分析：

**1. 根本原因归因：**
- **设备健康度下降**：${deviceName}(${deviceId}) 当前健康评分 ${worstDevice?.healthScore ?? 85}，劣化趋势明显。
- **进给倍率调整**：检测到操作员在异常时段将进给倍率从 100% 下调，疑似应对振动增加。
- **刀具负载异常**：主轴负载在异常时段上升约 12%，推测刀具已进入磨损剧烈期。

**2. 建议措施：**
- 优先检查 ${deviceName} 的刀具磨损状态，特别是 T03 号刀具。
- 询问操作员调低进给倍率的具体原因（是否发现振动增加）。
- 安排预防性维护，避免非计划停机。

**3. 预计收益：**
- 恢复标准节拍后，单班产出可增加约 12 件。
- 预防性维护可减少约 40% 的非计划停机时间。`);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">生产节拍智能分析</h1>
          <p className="text-slate-500">自动识别产线瓶颈并进行 AI 根因归因</p>
        </div>
        <Button icon={<History size={16} />} onClick={() => navigate('/work-orders')}>查看历史报告</Button>
      </div>

      <Alert
        title={warningDevices.length > 0 ? '检测到加工耗时异常' : '节拍运行正常'}
        description={warningDevices.length > 0
          ? `10:00 时段平均节拍时间为 ${avgCycleTime}s，超过基线 ${deviation}%。建议立即进行归因分析。`
          : `当前平均节拍时间 ${avgCycleTime}s，偏差 ${deviation > 0 ? '+' : ''}${deviation}%，整体运行平稳。`}
        type={warningDevices.length > 0 ? 'warning' : 'info'}
        showIcon
        icon={<AlertTriangle className={warningDevices.length > 0 ? 'animate-pulse' : ''} />}
        action={
          <Button size="small" type="primary" ghost onClick={handleShowAiReport}>
            AI 归因分析
          </Button>
        }
        className={warningDevices.length > 0 ? 'border-amber-100 bg-amber-50 shadow-sm' : ''}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="平均节拍时间" 
            value={avgCycleTime} 
            suffix="s" 
            styles={{ value: { color: deviation > 5 ? '#cf1322' : '#3f8600' } }}
            prefix={deviation > 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />} 
          />
          <div className="text-xs text-slate-500 mt-2 flex justify-between">
            <span>目标: 50s</span>
            <span className={deviation > 0 ? 'text-red-500 font-medium' : 'text-green-500 font-medium'}>{deviation > 0 ? '+' : ''}{deviation}%</span>
          </div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="OEE 损失 (节拍)" 
            value={oeeLoss} 
            suffix="%" 
            styles={{ value: { color: oeeLoss > 10 ? '#cf1322' : '#3f8600' } }}
          />
          <div className="text-xs text-slate-500 mt-2">由于微小停机与降速导致</div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="班次已产出" 
            value={200 - Math.round(deviation * 2)} 
            prefix={<TrendingDown size={16} className="text-green-500" />} 
          />
          <div className="text-xs text-slate-500 mt-2">距离目标还差 {Math.round(deviation * 2)} 件</div>
        </Card>
      </div>

      <Card 
        title={<div className="flex items-center gap-2"><Activity size={18} /> 实时节拍趋势</div>}
        extra={<Tag color="processing">实时更新中</Tag>}
        className="shadow-sm"
      >
        <ReactECharts option={option} style={{ height: 350 }} />
      </Card>

      <Drawer
        title={
          <div className="flex items-center gap-2">
            <Sparkles className="text-purple-500" size={20} />
            <span>AI 生产节拍归因报告</span>
          </div>
        }
        placement="right"
        onClose={() => setIsDrawerOpen(false)}
        open={isDrawerOpen}
        size="large"
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setIsDrawerOpen(false)}>关闭</Button>
            <Button type="primary" icon={<ChevronRight size={16} />}>下发优化策略</Button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div className="text-xs font-bold text-slate-400 uppercase mb-2">异常上下文</div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500">设备编号</div>
                <div className="font-medium text-sm">CNC-001</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">异常时段</div>
                <div className="font-medium text-sm">10:00 - 10:15</div>
              </div>
            </div>
          </div>

          <div className="prose prose-sm max-w-none">
            {streaming.isStreaming && (
              <div className="flex items-center gap-2 text-slate-400 italic mb-3">
                <Sparkles size={16} className="animate-spin" /> 正在深度分析传感器波形与操作日志...
              </div>
            )}
            <StreamingMarkdown
              source={aiReportSource}
              speed={20}
              showSkip
            />
          </div>

          {!streaming.isStreaming && streaming.text && (
            <div className="mt-8">
              <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                <History size={16} /> 关联事件溯源
              </h4>
              <Timeline
                items={[
                  {
                    color: 'red',
                    children: '10:05 进给倍率调低至 80% (手动触发)',
                  },
                  {
                    color: 'orange',
                    children: '10:02 主轴负载升至 112% (预警阈值)',
                  },
                  {
                    color: 'green',
                    children: '08:00 本班次加工开始',
                  },
                ]}
              />
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
};

export default CycleTimeAnalysis;
