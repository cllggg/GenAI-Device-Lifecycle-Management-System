/**
 * AI 工艺参数自调优 (P4-3)
 *  - 基于实时工况 + 质量数据 推荐 主轴/进给/冷却/夹紧 4 大类参数
 *  - 一键"下发到设备"模拟 3s 状态切换
 *  - 每次下发记录到历史, 管理员可回滚
 */
import React, { useMemo, useState } from 'react';
import { Card, Tag, Button, Tooltip, Modal, Statistic, Empty, Tabs, Switch, Space, message, Timeline } from 'antd';
import { Sparkles, Cpu, Zap, Droplets, Wrench, History, Send, RotateCcw, TrendingUp, AlertTriangle, CheckCircle2, Beaker } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import type { Device } from '../types';

interface ParamSet {
  key: string;
  category: '主轴' | '进给' | '冷却' | '夹紧';
  name: string;
  unit: string;
  current: number;
  recommended: number;
  min: number;
  max: number;
  step: number;
  /** 推荐理由 (AI) */
  reason: string;
  /** 期望提升 (OEE / 良率 / 能耗) */
  expectedGain: string;
}

interface Props {
  device: Device;
}

const CATEGORY_META: Record<ParamSet['category'], { color: string; icon: React.ReactNode; label: string }> = {
  '主轴': { color: 'red', icon: <Cpu size={14} />, label: '主轴单元' },
  '进给': { color: 'blue', icon: <Zap size={14} />, label: '进给轴' },
  '冷却': { color: 'cyan', icon: <Droplets size={14} />, label: '冷却系统' },
  '夹紧': { color: 'orange', icon: <Wrench size={14} />, label: '夹具/压紧' },
};

/**
 * 根据设备实时数据 + 健康分 推导一套推荐参数。
 * 全部使用确定性算法 (mock), 真实环境替换为 PHM 优化求解器。
 */
function deriveRecommendations(device: Device): ParamSet[] {
  const score = device.healthScore;
  const temp = device.realtime?.temperature ?? 50;
  const vibration = device.realtime?.vibration ?? 2.0;
  const load = device.realtime?.load ?? 50;
  const current = device.realtime?.current ?? 10;

  // 基础调整: 健康分越低, 越建议"保守" (降速/降温)
  const decay = (100 - score) / 100; // 0~1
  const sp1 = Math.max(8000, Math.min(18000, 12000 - decay * 4000 - (vibration - 2.0) * 1500));

  return [
    {
      key: 'spindle.speed', category: '主轴', name: '主轴转速', unit: 'rpm',
      current: 12000, recommended: Math.round(sp1), min: 5000, max: 20000, step: 100,
      reason: `设备健康分 ${score},主轴振动 ${vibration.toFixed(2)} mm/s 超阈值,降速可降低轴承负载。`,
      expectedGain: 'OEE +1.2% / 主轴寿命 +12%',
    },
    {
      key: 'spindle.feedRate', category: '进给', name: '进给倍率', unit: '%',
      current: 100, recommended: Math.round(100 - decay * 25), min: 30, max: 120, step: 5,
      reason: `进给负载 ${load.toFixed(1)}% 偏高,适当降速可减少主轴切削阻力。`,
      expectedGain: '良率 +0.8% / 振动 ↓18%',
    },
    {
      key: 'coolant.flow', category: '冷却', name: '冷却液流量', unit: 'L/min',
      current: 8, recommended: +(8 + (temp - 50) * 0.15 + decay * 0.6).toFixed(1), min: 2, max: 20, step: 0.5,
      reason: `主轴温度 ${temp.toFixed(1)}°C 接近警戒值,提升冷却可延缓热漂移。`,
      expectedGain: '热漂移 ↓35% / 主轴寿命 +8%',
    },
    {
      key: 'coolant.pressure', category: '冷却', name: '冷却压力', unit: 'bar',
      current: 5, recommended: +(5 + decay * 1.5).toFixed(1), min: 2, max: 12, step: 0.1,
      reason: '高负载切削需要更高冷却穿透力。',
      expectedGain: '刀具寿命 +6%',
    },
    {
      key: 'clamp.force', category: '夹紧', name: '夹紧力', unit: 'kN',
      current: 12, recommended: +(12 + decay * 3).toFixed(1), min: 4, max: 25, step: 0.5,
      reason: '进给下降后,提升夹紧力以补偿振动导致的工件位移风险。',
      expectedGain: '加工变形 ↓22%',
    },
    {
      key: 'axis.accel', category: '进给', name: '加速度', unit: 'mm/s²',
      current: 1500, recommended: Math.round(1500 - decay * 400), min: 500, max: 3000, step: 50,
      reason: '降速时同步降低加速度,保持运动曲线平滑。',
      expectedGain: '振动 ↓10%',
    },
    {
      key: 'spindle.taperTemp', category: '主轴', name: '主轴锥孔温度上限', unit: '°C',
      current: 70, recommended: +(70 - decay * 8).toFixed(1), min: 50, max: 90, step: 1,
      reason: '主轴轴承存在潜在磨损,收紧温度上限可提前预警。',
      expectedGain: '故障预警提前 4h',
    },
    {
      key: 'axis.currentLimit', category: '主轴', name: '主轴电流上限', unit: 'A',
      current: 22, recommended: +(22 - (current - 10) * 0.3 - decay * 1.5).toFixed(1), min: 8, max: 30, step: 0.5,
      reason: `当前电流 ${current.toFixed(1)} A 偏高,降低上限可在过载前主动降速。`,
      expectedGain: '电耗 ↓4% / 故障率 ↓6%',
    },
  ];
}

interface DispatchRecord {
  id: string;
  time: string;
  category: string;
  param: string;
  before: number;
  after: number;
  operator: string;
  result: 'success' | 'failed';
  note?: string;
}

const SelfTuningPanel: React.FC<Props> = ({ device }) => {
  const recommendations = useMemo(() => deriveRecommendations(device), [device]);
  const [activeCat, setActiveCat] = useState<ParamSet['category']>('主轴');
  const [autoAccept, setAutoAccept] = useState(false);
  const [history, setHistory] = useState<DispatchRecord[]>([
    { id: 'H-1', time: '2023-10-24 10:20', category: '冷却', param: '冷却液流量', before: 8, after: 8.7, operator: 'AI 自动', result: 'success', note: '温度回落 3.4°C' },
    { id: 'H-2', time: '2023-10-23 14:50', category: '进给', param: '进给倍率', before: 100, after: 90, operator: '张工', result: 'success', note: 'OEE +0.6%' },
  ]);
  const [sending, setSending] = useState<string | null>(null);
  const [previewParam, setPreviewParam] = useState<ParamSet | null>(null);

  const filtered = recommendations.filter(r => r.category === activeCat);

  const handleDispatch = (p: ParamSet, operator: string = 'AI 自动') => {
    setSending(p.key);
    setTimeout(() => {
      const rec: DispatchRecord = {
        id: `H-${history.length + 1}`,
        time: new Date().toLocaleString('zh-CN', { hour12: false }),
        category: p.category, param: p.name, before: p.current, after: p.recommended, operator, result: 'success',
        note: p.expectedGain,
      };
      setHistory(h => [rec, ...h]);
      setSending(null);
      message.success(`✅ ${p.name} 已下发: ${p.current}${p.unit} → ${p.recommended}${p.unit}`);
    }, 1500);
  };

  const handleDispatchAll = () => {
    recommendations.forEach((p, i) => {
      setTimeout(() => handleDispatch(p, autoAccept ? 'AI 自动' : '工程师 张工'), i * 600);
    });
  };

  const totalGain = recommendations.length;
  const completed = history.filter(h => h.result === 'success').length;

  return (
    <div className="space-y-4">
      {/* 概览卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card size="small" className="!rounded-xl">
          <Statistic
            title={<span className="text-xs text-slate-500 flex items-center gap-1"><Sparkles size={12} className="text-primary"/>AI 待优化参数</span>}
            value={totalGain} suffix="项"
            valueStyle={{ fontSize: 20, color: '#6366f1' }}
          />
        </Card>
        <Card size="small" className="!rounded-xl">
          <Statistic
            title={<span className="text-xs text-slate-500 flex items-center gap-1"><TrendingUp size={12} className="text-green-500"/>累计下发成功</span>}
            value={completed} suffix="次"
            valueStyle={{ fontSize: 20, color: '#10b981' }}
          />
        </Card>
        <Card size="small" className="!rounded-xl">
          <Statistic
            title={<span className="text-xs text-slate-500 flex items-center gap-1"><Beaker size={12} className="text-cyan-500"/>预计 OEE 提升</span>}
            value="+2.1" suffix="%"
            valueStyle={{ fontSize: 20, color: '#06b6d4' }}
          />
        </Card>
        <Card size="small" className="!rounded-xl">
          <Statistic
            title={<span className="text-xs text-slate-500 flex items-center gap-1"><AlertTriangle size={12} className="text-orange-500"/>参数风险等级</span>}
            value="低" suffix="(健康分" 
            valueStyle={{ fontSize: 20, color: '#10b981' }}
          />
        </Card>
      </div>

      <Card size="small" className="!rounded-xl">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-primary" />
            <span className="font-bold text-slate-800">AI 工艺参数推荐</span>
            <Tag color="purple">基于 {device.id} 实时工况</Tag>
          </div>
          <Space>
            <span className="text-xs text-slate-500">AI 自动下发</span>
            <Switch size="small" checked={autoAccept} onChange={setAutoAccept} />
            <Button type="primary" icon={<Send size={14}/>} size="small" onClick={handleDispatchAll}>
              一键下发全部
            </Button>
          </Space>
        </div>

        <Tabs
          activeKey={activeCat}
          onChange={(k) => setActiveCat(k as ParamSet['category'])}
          items={(['主轴', '进给', '冷却', '夹紧'] as ParamSet['category'][]).map(cat => ({
            key: cat, label: <span className="flex items-center gap-1" style={{ color: CATEGORY_META[cat].color === 'red' ? '#ef4444' : CATEGORY_META[cat].color === 'blue' ? '#3b82f6' : CATEGORY_META[cat].color === 'cyan' ? '#06b6d4' : '#f97316' }}>{CATEGORY_META[cat].icon}{CATEGORY_META[cat].label}</span>,
          }))}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
          {filtered.length === 0 ? (
            <div className="col-span-2"><Empty description="该分类暂无可优化项" /></div>
          ) : filtered.map(p => {
            const delta = ((p.recommended - p.current) / p.current) * 100;
            const deltaColor = Math.abs(delta) < 0.5 ? 'text-slate-500' : (delta > 0 ? 'text-green-600' : 'text-orange-600');
            return (
              <div key={p.key} className="border border-slate-200 rounded-lg p-3 hover:shadow-md transition-shadow bg-gradient-to-br from-white to-slate-50">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">{p.name}</span>
                      <Tag color={CATEGORY_META[p.category].color}>{p.category}</Tag>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">单位: {p.unit}</div>
                  </div>
                  <Tooltip title="查看 AI 推荐理由">
                    <Button type="text" size="small" icon={<Sparkles size={12}/>} onClick={() => setPreviewParam(p)} />
                  </Tooltip>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div className="bg-slate-100 rounded p-2 text-center">
                    <div className="text-[10px] text-slate-500">当前值</div>
                    <div className="text-base font-bold text-slate-700">{p.current}{p.unit}</div>
                  </div>
                  <div className="bg-gradient-to-br from-primary/10 to-purple-500/10 border border-primary/20 rounded p-2 text-center">
                    <div className="text-[10px] text-primary font-semibold">AI 推荐 ✨</div>
                    <div className="text-base font-bold text-primary">{p.recommended}{p.unit}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className={deltaColor}>
                    {delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} {Math.abs(delta).toFixed(1)}%
                  </span>
                  <span className="text-green-600">{p.expectedGain}</span>
                </div>

                <div className="flex gap-1.5 mt-2">
                  <Button
                    size="small"
                    type="primary"
                    block
                    icon={<Send size={12}/>}
                    loading={sending === p.key}
                    onClick={() => handleDispatch(p)}
                  >
                    {sending === p.key ? '下发中…' : '一键下发'}
                  </Button>
                  <Tooltip title="回滚到原值">
                    <Button size="small" icon={<RotateCcw size={12}/>} />
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 历史时间线 */}
      <Card size="small" className="!rounded-xl">
        <div className="flex items-center gap-2 mb-3">
          <History size={16} className="text-slate-600" />
          <span className="font-bold text-slate-800">下发历史</span>
          <Tag>{history.length} 条</Tag>
        </div>
        {history.length === 0 ? (
          <Empty description="暂无下发历史" />
        ) : (
          <Timeline
            items={history.slice(0, 6).map(h => ({
              color: h.result === 'success' ? 'green' : 'red',
              dot: h.result === 'success' ? <CheckCircle2 size={14} className="text-green-500"/> : <AlertTriangle size={14} className="text-red-500"/>,
              children: (
                <div className="text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">{h.param}</span>
                    <Tag color="blue">{h.category}</Tag>
                    <span className="text-xs text-slate-500">{h.operator}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    {h.before} → <span className="text-primary font-semibold">{h.after}</span>
                    {h.note && <span className="ml-2 text-xs text-green-600">· {h.note}</span>}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{h.time}</div>
                </div>
              ),
            }))}
          />
        )}
      </Card>

      {/* 详情弹窗 */}
      <Modal
        open={!!previewParam}
        onCancel={() => setPreviewParam(null)}
        footer={null}
        title={previewParam ? `AI 推荐理由 · ${previewParam.name}` : ''}
        width={680}
      >
        {previewParam && (
          <div className="space-y-3">
            <div className="bg-gradient-to-r from-primary/10 to-purple-500/10 border border-primary/20 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Sparkles size={16} className="text-primary mt-0.5"/>
                <div className="text-sm text-slate-700 leading-relaxed">
                  {previewParam.reason}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-50 rounded p-2">
                <div className="text-[10px] text-slate-500">当前值</div>
                <div className="text-lg font-bold">{previewParam.current}{previewParam.unit}</div>
              </div>
              <div className="bg-primary/10 rounded p-2">
                <div className="text-[10px] text-primary">推荐值</div>
                <div className="text-lg font-bold text-primary">{previewParam.recommended}{previewParam.unit}</div>
              </div>
              <div className="bg-green-50 rounded p-2">
                <div className="text-[10px] text-green-600">预期收益</div>
                <div className="text-xs font-semibold text-green-700 mt-1">{previewParam.expectedGain}</div>
              </div>
            </div>

            <ReactECharts
              style={{ height: 180 }}
              option={{
                grid: { left: 30, right: 20, top: 20, bottom: 30 },
                xAxis: { type: 'category', data: Array.from({ length: 24 }, (_, i) => `${i}h`) },
                yAxis: { type: 'value', name: previewParam.unit },
                series: [
                  {
                    name: '历史值',
                    type: 'line', smooth: true, showSymbol: false,
                    data: Array.from({ length: 24 }, (_, i) => previewParam.current + Math.sin(i / 3) * previewParam.current * 0.1),
                    itemStyle: { color: '#94a3b8' }, areaStyle: { color: '#cbd5e1', opacity: 0.3 },
                  },
                  {
                    name: 'AI 推荐',
                    type: 'line', smooth: true, showSymbol: false,
                    data: Array.from({ length: 24 }, () => previewParam.recommended),
                    itemStyle: { color: '#6366f1' }, lineStyle: { type: 'dashed' },
                  },
                ],
              }}
            />

            <div className="flex justify-end gap-2">
              <Button onClick={() => setPreviewParam(null)}>关闭</Button>
              <Button type="primary" icon={<Send size={14}/>} onClick={() => { handleDispatch(previewParam); setPreviewParam(null); }}>
                一键下发到设备
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SelfTuningPanel;
