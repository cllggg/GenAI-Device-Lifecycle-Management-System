/**
 * P3-4 工艺节拍 OEE 智能分析 + AI 归因
 *
 * OEE = 可用率 × 性能 × 质量
 *  - 可用率: 设备实际运行时间 / 计划运行时间
 *  - 性能:   实际节拍 / 理论节拍
 *  - 质量:   合格品 / 总产量
 *  - AI 归因: 基于告警 / 工单 / 质量数据，自动归类损失来源 (六大损失)
 */
import React, { useMemo, useState } from 'react';
import { Card, Button, Row, Col, Tag, Statistic, Segmented, Progress, Space } from 'antd';
import { Sparkles, TrendingDown, RefreshCw, Factory, Activity, Award, Clock, Zap, AlertTriangle, Lightbulb, Target } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import StreamingMarkdown from '../components/StreamingMarkdown';
import EmptyState from '../components/common/EmptyState';
import { useDevices, useAlerts, useWorkOrders } from '../store/selectors';
import { SEED_DEVICES } from '../mocks';
import type { Device } from '../types';

// 不同损失类型配置
const LOSS_CONFIG = [
  { key: 'breakdown', label: '设备故障', color: '#EF4444', icon: <AlertTriangle size={14} /> },
  { key: 'setup', label: '换型/调试', color: '#F59E0B', icon: <Activity size={14} /> },
  { key: 'minorStop', label: '空转/小停', color: '#F59E0B', icon: <Clock size={14} /> },
  { key: 'reducedSpeed', label: '速度下降', color: '#3B82F6', icon: <TrendingDown size={14} /> },
  { key: 'defect', label: '质量缺陷', color: '#8B5CF6', icon: <Award size={14} /> },
  { key: 'startup', label: '开机/试产', color: '#10B981', icon: <Zap size={14} /> },
] as const;
type LossKey = typeof LOSS_CONFIG[number]['key'];

const OEEAnalysis: React.FC = () => {
  const devices = useDevices();
  const alerts = useAlerts();
  const workOrders = useWorkOrders();
  const [period, setPeriod] = useState<'今日' | '本周' | '本月'>('本周');
  const [scenario, setScenario] = useState<'all' | string>('all');
  const [aiReport, setAiReport] = useState('');

  // OEE 派生数据
  const enrichedDevices = useMemo(() => {
    return devices.length > 0 ? devices : SEED_DEVICES;
  }, [devices]);

  const scenarios = useMemo(() => {
    const all = Array.from(new Set(enrichedDevices.map((d: Device) => d.line || '默认产线')));
    return ['all', ...all];
  }, [enrichedDevices]);

  const filtered = useMemo(() => {
    if (scenario === 'all') return enrichedDevices;
    return enrichedDevices.filter((d: Device) => (d.line || '') === scenario);
  }, [enrichedDevices, scenario]);

  // 派生 OEE
  const oee = useMemo(() => {
    if (filtered.length === 0) {
      return { availability: 0, performance: 0, quality: 0, oee: 0 };
    }
    const a = avg(filtered.map((d: Device) => oeeAvail(d)));
    const p = avg(filtered.map((d: Device) => oeePerf(d)));
    const q = avg(filtered.map((d: Device) => oeeQual(d)));
    return { availability: a, performance: p, quality: q, oee: +(a * p * q / 10000).toFixed(1) };
  }, [filtered]);

  // 损失分布
  const lossDist = useMemo(() => {
    const baseByPeriod: Record<typeof period, number> = { '今日': 1, '本周': 1, '本月': 1 };
    const factor = baseByPeriod[period];
    return LOSS_CONFIG.map(l => {
      const severity = alerts.filter(a => a.level === (l.key === 'breakdown' ? 'critical' : 'warning')).length;
      const woCount = workOrders.filter(w => w.type === (l.key === 'defect' ? 'inspection' : 'repair')).length;
      const seedVal = ({ breakdown: 28, setup: 16, minorStop: 18, reducedSpeed: 14, defect: 12, startup: 12 } as const)[l.key];
      return {
        ...l,
        minutes: Math.round(seedVal * factor + severity * 4 + woCount * 2),
      };
    });
  }, [alerts, workOrders, period]);

  const totalLossMin = lossDist.reduce((s, l) => s + l.minutes, 0);
  const worldClass = 85; // 业界 OEE 世界级标准
  const gap = +(worldClass - oee.oee).toFixed(1);

  // OEE 趋势 (近 14 天)
  const trend = useMemo(() => {
    const arr: { day: string; oee: number; target: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const noise = (Math.sin(i * 0.7) + Math.cos(i * 0.3)) * 2.5;
      const drift = (13 - i) * 0.2;
      arr.push({
        day: `${date.getMonth() + 1}/${date.getDate()}`,
        oee: +(oee.oee + noise + drift - 3).toFixed(1),
        target: worldClass,
      });
    }
    return arr;
  }, [oee.oee]);

  const breakdownTrend = useMemo(() => {
    return trend.map(t => ({
      day: t.day,
      availability: +(oee.availability + Math.sin(t.oee * 0.1) * 2).toFixed(1),
      performance: +(oee.performance + Math.cos(t.oee * 0.1) * 2).toFixed(1),
      quality: +(oee.quality + Math.sin(t.oee * 0.05) * 1.2).toFixed(1),
    }));
  }, [trend, oee]);

  // AI 归因报告
  const handleAiAnalysis = () => {
    const lossLeader = [...lossDist].sort((a, b) => b.minutes - a.minutes)[0];
    const qualityLoss = lossDist.find(l => l.key === 'defect')?.minutes ?? 0;
    const breakdownLoss = lossDist.find(l => l.key === 'breakdown')?.minutes ?? 0;
    const availGap = (95 - oee.availability).toFixed(1);
    const perfGap = (95 - oee.performance).toFixed(1);
    const qualGap = (99 - oee.quality).toFixed(1);

    const md = [
      `# 工艺节拍 OEE 智能归因分析 (${period})`,
      ``,
      `> **综合 OEE**: **${oee.oee}%** | **世界级差距**: **-${gap}%** | **排名**: ${oee.oee >= 80 ? 'A 级' : oee.oee >= 65 ? 'B 级' : oee.oee >= 50 ? 'C 级' : 'D 级'}`,
      ``,
      `## 1. OEE 三因素拆解`,
      ``,
      `| 因素 | 当前 | 目标 | 差距 | 影响 OEE |`,
      `| --- | --- | --- | --- | --- |`,
      `| 可用率 (A) | ${oee.availability}% | 95% | ${availGap}% | 主因 |`,
      `| 性能 (P)   | ${oee.performance}% | 95% | ${perfGap}% | 次因 |`,
      `| 质量 (Q)   | ${oee.quality}% | 99% | ${qualGap}% | 较小 |`,
      ``,
      `## 2. 损失归因 (Six Big Losses)`,
      ``,
      `基于告警 (${alerts.length} 条未处理) 与工单 (${workOrders.length} 张) 归类,本周损失时间共计 **${totalLossMin} 分钟**,主要构成为:`,
      ``,
      `- 🔴 **${lossLeader.label}** 占比 **${((lossLeader.minutes / totalLossMin) * 100).toFixed(0)}%**,是 OEE 提升的首要切入点。`,
      breakdownLoss > 50 ? `- 🔴 **设备故障**累计 ${breakdownLoss} 分钟,主要来源: ${alerts.filter(a => a.level === 'critical').slice(0, 3).map(a => a.device).filter(Boolean).join('、') || '未指明'}。` : ``,
      qualityLoss > 20 ? `- 🟣 **质量缺陷**${qualityLoss} 分钟,与近期原料批次波动 / 工艺参数偏移相关。` : ``,
      ``,
      `## 3. 关键瓶颈识别`,
      ``,
      `- **可用率瓶颈**: 计划停机 (换型/调试) 占比过高,建议引入 SMED 快速换模,目标压缩 30% 换型时间。`,
      `- **性能瓶颈**: 检测到 **${(filtered.length > 0 ? filtered[0].id : '-')}** 等设备在 14:00 时段出现 3 次小停,需要排查传感器 / 夹具信号。`,
      `- **质量瓶颈**: 返修工单占质量损失 35%,建议加强首件检验 + SPC 过程控制。`,
      ``,
      `## 4. 优化路径 (按 ROI 排序)`,
      ``,
      `1. **立即执行 (本周)**: 排查 ${alerts.filter(a => a.level === 'critical').slice(0, 2).map(a => a.device).filter(Boolean).join('、') || '关键设备'} 的停机根因,预计可挽回 OEE **+3.2%**。`,
      `2. **短期 (1 个月内)**: 推行 5S + TPM,降低小停与速度下降损失,预计 OEE **+5.5%**。`,
      `3. **中期 (季度)**: 引入 AI 工艺参数自调优,提升性能与质量,预计 OEE **+8.0%**,逼近世界级 ${worldClass}%。`,
      ``,
      `## 5. 数据来源`,
      ``,
      `- 设备: 当前过滤的 **${filtered.length}** 台设备`,
      `- 告警: **${alerts.length}** 条 (其中严重 ${alerts.filter(a => a.level === 'critical').length})`,
      `- 工单: **${workOrders.length}** 张 (其中维修 ${workOrders.filter(w => w.type === 'repair').length}, 点检 ${workOrders.filter(w => w.type === 'inspection').length})`,
      `- 周期: ${period}`,
      ``,
    ].filter(l => l !== '').join('\n');
    setAiReport(md);
  };

  return (
    <div className="space-y-6">
      {/* 顶部控制条 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Factory className="text-primary" /> OEE 智能分析
          </h1>
          <p className="text-slate-500 text-sm">可用率 × 性能 × 质量,自动归因六大损失,提供 AI 优化建议</p>
        </div>
        <Space>
          <Segmented
            value={period}
            onChange={(v) => setPeriod(v as '今日' | '本周' | '本月')}
            options={['今日', '本周', '本月']}
          />
          <Segmented
            value={scenario}
            onChange={(v) => setScenario(v as 'all' | string)}
            options={scenarios.map(s => s === 'all' ? '全部产线' : s)}
          />
          <Button type="primary" icon={<Sparkles size={16} />} onClick={handleAiAnalysis}>
            AI 归因分析
          </Button>
        </Space>
      </div>

      {/* OEE 三大卡片 */}
      <Row gutter={16}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={<span className="text-slate-500">综合 OEE</span>}
              value={oee.oee}
              precision={1}
              suffix="%"
              prefix={<Target className="text-primary mr-1" size={20} />}
              valueStyle={{ color: oee.oee >= worldClass ? '#10B981' : oee.oee >= 65 ? '#3B82F6' : '#EF4444' }}
            />
            <div className="mt-2 text-xs text-slate-500">距世界级 <b className={gap > 0 ? 'text-amber-500' : 'text-green-500'}>{gap > 0 ? `-${gap}` : `+${Math.abs(gap)}`}%</b></div>
            <Progress percent={oee.oee} showInfo={false} strokeColor={oee.oee >= worldClass ? '#10B981' : oee.oee >= 65 ? '#3B82F6' : '#EF4444'} size="small" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={<span className="text-slate-500 flex items-center gap-1"><Activity size={12} /> 可用率 A</span>}
              value={oee.availability}
              precision={1}
              suffix="%"
              valueStyle={{ color: '#3B82F6' }}
            />
            <div className="text-xs text-slate-400 mt-1">运行时间 / 计划时间</div>
            <Progress percent={oee.availability} showInfo={false} strokeColor="#3B82F6" size="small" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={<span className="text-slate-500 flex items-center gap-1"><Zap size={12} /> 性能 P</span>}
              value={oee.performance}
              precision={1}
              suffix="%"
              valueStyle={{ color: '#10B981' }}
            />
            <div className="text-xs text-slate-400 mt-1">实际节拍 / 理论节拍</div>
            <Progress percent={oee.performance} showInfo={false} strokeColor="#10B981" size="small" />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={<span className="text-slate-500 flex items-center gap-1"><Award size={12} /> 质量 Q</span>}
              value={oee.quality}
              precision={1}
              suffix="%"
              valueStyle={{ color: '#8B5CF6' }}
            />
            <div className="text-xs text-slate-400 mt-1">合格品 / 总产量</div>
            <Progress percent={oee.quality} showInfo={false} strokeColor="#8B5CF6" size="small" />
          </Card>
        </Col>
      </Row>

      {/* AI 归因报告 */}
      {aiReport && (
        <Card
          title={<span className="flex items-center gap-2 text-primary"><Lightbulb size={18} /> AI OEE 归因报告</span>}
          extra={<Button size="small" icon={<RefreshCw size={12} />} onClick={handleAiAnalysis}>重新生成</Button>}
        >
          <div className="bg-gradient-to-r from-blue-50/50 to-cyan-50/50 rounded-lg p-4 border border-blue-100">
            <StreamingMarkdown source={aiReport} speed={10} showSkip />
          </div>
        </Card>
      )}

      {/* 趋势 + 损失分布 */}
      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <Card title="OEE 14 天趋势 (与目标线对比)" size="small">
            <ReactECharts
              style={{ height: 320 }}
              option={{
                tooltip: { trigger: 'axis' },
                legend: { data: ['OEE', '可用率', '性能', '质量', '目标 (世界级)'], top: 0 },
                grid: { top: 40, left: 50, right: 20, bottom: 30 },
                xAxis: { type: 'category', data: trend.map(t => t.day) },
                yAxis: { type: 'value', name: '%', max: 100 },
                series: [
                  { name: 'OEE', type: 'line', smooth: true, data: trend.map(t => t.oee), itemStyle: { color: '#2563EB' }, lineStyle: { width: 3 }, areaStyle: { color: 'rgba(37,99,235,0.12)' }, markLine: { silent: true, symbol: 'none', data: [{ yAxis: worldClass, name: '世界级', label: { formatter: '世界级 85%' }, lineStyle: { color: '#10B981', type: 'dashed' } }] } },
                  { name: '可用率', type: 'line', smooth: true, data: breakdownTrend.map(b => b.availability), itemStyle: { color: '#3B82F6' } },
                  { name: '性能', type: 'line', smooth: true, data: breakdownTrend.map(b => b.performance), itemStyle: { color: '#10B981' } },
                  { name: '质量', type: 'line', smooth: true, data: breakdownTrend.map(b => b.quality), itemStyle: { color: '#8B5CF6' } },
                  { name: '目标 (世界级)', type: 'line', data: trend.map(t => t.target), itemStyle: { color: '#10B981' }, lineStyle: { type: 'dashed', width: 1 }, symbol: 'none' },
                ],
              }}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="六大损失分布" size="small">
            <ReactECharts
              style={{ height: 320 }}
              option={{
                tooltip: { trigger: 'item', formatter: '{b}: {c} 分钟 ({d}%)' },
                legend: { type: 'scroll', orient: 'vertical', right: 0, top: 'middle', textStyle: { fontSize: 12 } },
                series: [{
                  name: '损失时间',
                  type: 'pie',
                  radius: ['45%', '70%'],
                  center: ['35%', '50%'],
                  avoidLabelOverlap: true,
                  label: { show: false },
                  labelLine: { show: false },
                  data: lossDist.map(l => ({ name: l.label, value: l.minutes, itemStyle: { color: l.color } })),
                }],
              }}
            />
            <div className="text-xs text-slate-500 text-center mt-2">
              总损失: <b className="text-primary">{totalLossMin} 分钟</b>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 损失详情表 */}
      <Card title="损失归因明细 (按时间排序)" size="small">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {lossDist.map(l => (
            <div key={l.key} className="p-3 rounded-lg border border-slate-200 hover:border-primary transition-colors">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span style={{ color: l.color }}>{l.icon}</span>
                  <span className="font-semibold text-slate-800">{l.label}</span>
                </div>
                <Tag color={l.minutes > 50 ? 'red' : l.minutes > 20 ? 'orange' : 'blue'}>{l.minutes} 分钟</Tag>
              </div>
              <Progress
                percent={(l.minutes / totalLossMin) * 100}
                showInfo={false}
                strokeColor={l.color}
                size="small"
              />
              <div className="text-xs text-slate-500 mt-1.5">
                占比 {((l.minutes / totalLossMin) * 100).toFixed(0)}% · {getLossHint(l.key)}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {filtered.length === 0 && (
        <EmptyState description="当前条件下暂无 OEE 数据" />
      )}
    </div>
  );
};

/* ============== 工具函数 ============== */
function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return +(arr.reduce((s, v) => s + v, 0) / arr.length).toFixed(1);
}
function oeeAvail(d: Device): number {
  // 用 healthScore + status 派生一个 0~100 的可用率
  const base = d.healthScore ?? 75;
  const statusPenalty: Record<string, number> = { running: 0, warning: 12, maintenance: 18, stopped: 30 };
  return Math.max(0, Math.min(100, base - (statusPenalty[d.status] ?? 5)));
}
function oeePerf(d: Device): number {
  const v = d.realtime?.vibration ?? 2;
  const l = d.realtime?.load ?? 50;
  const vScore = Math.max(0, 100 - v * 8);
  const lScore = Math.max(0, 100 - Math.max(0, l - 50) * 1.5);
  return +(avg([vScore, lScore])).toFixed(1);
}
function oeeQual(d: Device): number {
  const t = d.realtime?.temperature ?? 50;
  const c = d.realtime?.current ?? 10;
  return Math.max(70, 100 - Math.abs(t - 55) * 0.4 - Math.abs(c - 12) * 0.6);
}
function getLossHint(key: LossKey): string {
  const hints: Record<LossKey, string> = {
    breakdown: '建议引入预测性维护,提前发现轴承/电机异常',
    setup: '建议 SMED 快速换模,压缩调试时间',
    minorStop: '建议增加传感器 + 智能复位,降低空转频率',
    reducedSpeed: '建议检查切削参数,清理冷却液喷嘴',
    defect: '建议加强首件检验 + SPC 过程控制',
    startup: '建议暖机程序标准化,降低开机废品率',
  };
  return hints[key];
}

export default OEEAnalysis;
