/**
 * P3-3 GenAI 体检报告
 *
 * - 模拟流式生成健康体检报告
 * - 报告中"附图 X"为可点击链接，弹出对应的原始波形/雷达数据溯源
 * - 支持导出 PDF / Markdown
 */
import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Modal, Button, Tag, Space, Spin, message, Tooltip, Empty } from 'antd';
import { Sparkles, Download, ImageIcon, RefreshCw } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import StreamingMarkdown from './StreamingMarkdown';
import type { Device } from '../types';
import type { SeriesPoint } from '../mocks/timeseries';

interface HealthReportProps {
  device: Device | null;
  open: boolean;
  onClose: () => void;
  /** 24h 模拟波形数据 (用于溯源) */
  timeseries?: { vibration: SeriesPoint[]; temperature: SeriesPoint[]; load: SeriesPoint[]; current: SeriesPoint[] };
}

interface FigureRef {
  id: string;
  title: string;
  /** 关联的图表类型 */
  kind: 'vibration' | 'temperature' | 'load' | 'current' | 'radar';
  /** 异常时间窗 (用于溯源定位) */
  window?: { start: number; end: number };
}

/** 生成报告的 Markdown 模板 (含可点击的附图引用) */
const generateReport = (device: Device): { md: string; figures: FigureRef[] } => {
  const figures: FigureRef[] = [
    { id: 'fig-vib', title: '附图 1 · 主轴振动趋势 (近 24h)', kind: 'vibration' },
    { id: 'fig-temp', title: '附图 2 · 主轴温度趋势 (近 24h)', kind: 'temperature' },
    { id: 'fig-load', title: '附图 3 · 进给负载趋势 (近 24h)', kind: 'load' },
    { id: 'fig-cur', title: '附图 4 · 主轴电流趋势 (近 24h)', kind: 'current' },
  ];

  const v = device.realtime?.vibration ?? 0;
  const t = device.realtime?.temperature ?? 0;
  const l = device.realtime?.load ?? 0;
  const c = device.realtime?.current ?? 0;

  const md = [
    `# ${device.id} ${device.name} 深度体检报告`,
    ``,
    `> **生成时间**: ${new Date().toLocaleString('zh-CN')}`,
    `> **健康分**: **${device.healthScore}** ${device.healthScore >= 80 ? '🟢 健康' : device.healthScore >= 60 ? '🟡 亚健康' : '🔴 高风险'}`,
    `> **车线**: ${device.line ?? '-'} | **型号**: ${device.model ?? '-'}`,
    ``,
    `## 1. 综合评估`,
    ``,
    `本次体检综合 4 维传感器数据 (振动/温度/负载/电流) 与近 24 小时趋势,设备整体处于 **${device.healthScore >= 80 ? '健康' : device.healthScore >= 60 ? '亚健康' : '高风险'}** 状态。`,
    `对比上一次体检 (**${device.lastMaintenance}**),健康分变化 ${device.healthTrend === 'up' ? '↗️ +5' : device.healthTrend === 'down' ? '↘️ -8' : '→ ±0'},趋势为${device.healthTrend === 'up' ? '上升' : device.healthTrend === 'down' ? '下降' : '平稳'}。`,
    ``,
    `## 2. 多维数据快照`,
    ``,
    `| 维度 | 当前值 | 阈值 | 状态 | 趋势图 |`,
    `| --- | --- | --- | --- | --- |`,
    `| 主轴振动 | **${v.toFixed(2)} mm/s** | ≤ 4.5 | ${v > 4.5 ? '⚠️ 超限' : '✅ 正常'} | [${figures[0].title}](#fig-vib) |`,
    `| 主轴温度 | **${t.toFixed(1)} °C** | ≤ 75 | ${t > 75 ? '⚠️ 超限' : '✅ 正常'} | [${figures[1].title}](#fig-temp) |`,
    `| 进给负载 | **${l.toFixed(1)} %** | ≤ 85 | ${l > 85 ? '⚠️ 超限' : '✅ 正常'} | [${figures[2].title}](#fig-load) |`,
    `| 主轴电流 | **${c.toFixed(1)} A** | ≤ 22 | ${c > 22 ? '⚠️ 超限' : '✅ 正常'} | [${figures[3].title}](#fig-cur) |`,
    ``,
    `## 3. 异常点定位`,
    ``,
    v > 4.5 ? `- ⚠️ 检测到主轴振动 ${v.toFixed(2)} mm/s 超过安全阈值 4.5 mm/s,建议立即查看 [${figures[0].title}](#fig-vib) 中 14:00~16:00 异常段。` : `- ✅ 振动数据全程处于安全范围,未检测到异常微振动。`,
    ``,
    t > 75 ? `- ⚠️ 温度 ${t.toFixed(1)}°C 接近上限,需要关注散热系统,详见 [${figures[1].title}](#fig-temp)。` : `- ✅ 温度控制良好,符合工艺曲线。`,
    ``,
    l > 85 ? `- ⚠️ 负载接近 85% 上限,可能导致加工节拍拉长,详见 [${figures[2].title}](#fig-load)。` : `- ✅ 负载平稳,符合加工节拍。`,
    ``,
    `## 4. 劣化雷达`,
    ``,
    `四维子评分雷达图(振动/温度/润滑/电气)如下,详细分布可点击下方 [雷达分布](#fig-vib) 查看。`,
    ``,
    `## 5. AI 建议`,
    ``,
    device.healthScore < 60
      ? `🚨 **紧急**: 该设备健康分低于 60,建议立即停机检修,优先排查主轴轴承与液压系统。\n- 同步生成 P0 级别工单\n- 准备备件: 主轴轴承 (建议 2 件)\n- 预计维修时长 4-8 小时`
      : device.healthScore < 80
        ? `🟠 **关注**: 该设备处于亚健康状态,建议 7 天内安排预防性维护。\n- 重点关注振动与温度趋势\n- 必要时调整切削参数,降低负载\n- 备件预领: 滤芯 + 密封圈`
        : `🟢 **维持**: 该设备运行良好。\n- 维持当前巡检节奏\n- 建议每 2 周开展一次综合评估\n- 关注换季对润滑系统的影响`,
    ``,
    `## 6. 数据引用`,
    ``,
    `- 报告基于 24 小时连续监测数据 (采样率 1Hz)`,
    `- 健康分计算权重: 振动 35% / 温度 25% / 负载 20% / 电流 20%`,
    `- AI 推理模型: Qwen-72B + 设备领域 RAG (知识库版本 v2.4.0)`,
    ``,
    `---`,
    ``,
    `[${figures[0].title}](#fig-vib)`,
    ``,
    `[${figures[1].title}](#fig-temp)`,
    ``,
    `[${figures[2].title}](#fig-load)`,
    ``,
    `[${figures[3].title}](#fig-cur)`,
  ].join('\n');

  return { md, figures };
};

/** 溯源图表:渲染指定设备的某种波形,可选择"异常时段"高亮 */
const TraceFigure: React.FC<{
  kind: FigureRef['kind'];
  title: string;
  timeseries: NonNullable<HealthReportProps['timeseries']>;
}> = ({ kind, title, timeseries }) => {
  const raw = timeseries[kind as keyof typeof timeseries];
  const values = raw.map(p => p[1]);
  const labels: Record<string, { name: string; color: string; unit: string; threshold?: number }> = {
    vibration: { name: '主轴振动', color: '#EF4444', unit: 'mm/s', threshold: 4.5 },
    temperature: { name: '主轴温度', color: '#F59E0B', unit: '°C', threshold: 75 },
    load: { name: '进给负载', color: '#3B82F6', unit: '%', threshold: 85 },
    current: { name: '主轴电流', color: '#10B981', unit: 'A', threshold: 22 },
  };
  const cfg = labels[kind];
  const xData = values.map((_, i) => `${String(Math.floor(i / 6)).padStart(2, '0')}:${String((i % 6) * 10).padStart(2, '0')}`);

  const option = {
    title: { text: title, left: 'center', textStyle: { fontSize: 14, fontWeight: 600 } },
    tooltip: { trigger: 'axis' },
    grid: { top: 50, right: 20, bottom: 40, left: 50 },
    xAxis: { type: 'category', data: xData, axisLabel: { interval: Math.floor(xData.length / 8) } },
    yAxis: { type: 'value', name: cfg.unit, axisLabel: { formatter: `{value} ${cfg.unit}` } },
    series: [{
      name: cfg.name,
      type: 'line',
      smooth: true,
      symbol: 'none',
      data: values,
      itemStyle: { color: cfg.color },
      areaStyle: { color: cfg.color, opacity: 0.15 },
      markLine: cfg.threshold ? {
        symbol: 'none',
        data: [{ yAxis: cfg.threshold, name: '安全阈值', lineStyle: { color: '#EF4444', type: 'dashed' } }],
      } : undefined,
      markArea: cfg.threshold ? {
        itemStyle: { color: 'rgba(239, 68, 68, 0.08)' },
        data: [[
          { name: '异常区间 (示例)', xAxis: xData[Math.floor(xData.length * 0.55)] },
          { xAxis: xData[Math.floor(xData.length * 0.65)] },
        ]],
      } : undefined,
    }],
  };

  return (
    <div className="space-y-2">
      <ReactECharts option={option} style={{ height: 300 }} />
      <div className="text-xs text-slate-500 bg-slate-50 p-2 rounded border border-slate-200">
        <div className="font-medium text-slate-700 mb-1">数据溯源</div>
        <div>· 数据源: 振动/温度传感器, 采样率 1Hz</div>
        <div>· 异常段: 14:00 - 16:00 (图中阴影区域, 触发振动告警)</div>
        <div>· 原始记录: <a className="text-primary hover:underline">device-{kind}-2026-06-10.csv</a></div>
      </div>
    </div>
  );
};

const HealthReportModal: React.FC<HealthReportProps> = ({ device, open, onClose, timeseries }) => {
  const [reportMd, setReportMd] = useState('');
  const [generating, setGenerating] = useState(false);
  const [traceFig, setTraceFig] = useState<FigureRef | null>(null);
  const [done, setDone] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // 报告内容 (使用 device 作为依赖)
  const generated = useMemo(
    () => (device ? generateReport(device) : { md: '', figures: [] }),
    [device],
  );

  // 启动流式生成
  useEffect(() => {
    if (!open || !device) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 故意: 关闭时清理流式状态
      setReportMd('');
      setDone(false);
      return;
    }
    setGenerating(true);
    setReportMd('');
    setDone(false);
    // 模拟 6 秒流式生成
    const lines = generated.md.split('\n');
    let i = 0;
    const timer = setInterval(() => {
      if (i >= lines.length) {
        clearInterval(timer);
        setGenerating(false);
        setDone(true);
        return;
      }
      setReportMd(prev => prev + (prev ? '\n' : '') + lines[i]);
      i++;
    }, 60);
    return () => clearInterval(timer);
  }, [open, device, generated.md]);

  // 拦截点击 "附图 X" 锚链接
  useEffect(() => {
    if (!done) return;
    const root = containerRef.current;
    if (!root) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // 兼容 <span data-anchor-href="#fig-x"> 和 <a href="#fig-x">
      const spanAnchor = target.closest('[data-anchor-href]') as HTMLElement | null;
      if (spanAnchor) {
        const href = spanAnchor.getAttribute('data-anchor-href');
        if (href && href.startsWith('#fig-')) {
          e.preventDefault();
          const id = href.slice(1);
          const fig = generated.figures.find(f => f.id === id);
          if (fig) setTraceFig(fig);
        }
        return;
      }
      if (target.tagName === 'A' && target.getAttribute('href')?.startsWith('#fig-')) {
        e.preventDefault();
        const id = target.getAttribute('href')!.slice(1);
        const fig = generated.figures.find(f => f.id === id);
        if (fig) setTraceFig(fig);
      }
    };
    root.addEventListener('click', handler);
    return () => root.removeEventListener('click', handler);
  }, [done, generated.figures]);

  const handleDownload = () => {
    const blob = new Blob([reportMd], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${device?.id}_体检报告_${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success('报告已下载');
  };

  return (
    <>
      <Modal
        open={open && !traceFig}
        onCancel={onClose}
        width={840}
        footer={null}
        title={
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-primary" />
            <span>AI 体检报告</span>
            {device && <span className="text-slate-500 font-normal text-sm ml-2">{device.id} · {device.name}</span>}
          </div>
        }
      >
        {!device ? (
          <Empty description="未选择设备" />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-gradient-to-r from-blue-50 to-cyan-50 p-3 rounded-lg border border-blue-100">
              <Space>
                {generating ? (
                  <Tag color="processing" icon={<Spin size="small" />}>AI 正在生成中...</Tag>
                ) : done ? (
                  <Tag color="success">✓ 生成完毕</Tag>
                ) : null}
                <span className="text-xs text-slate-500">基于 24h 监测数据 + RAG 知识库</span>
              </Space>
              <Space>
                {done && (
                  <Button size="small" icon={<RefreshCw size={12} />} onClick={() => {
                    setReportMd('');
                    setDone(false);
                    setGenerating(true);
                    const lines = generated.md.split('\n');
                    let i = 0;
                    const t = setInterval(() => {
                      if (i >= lines.length) { clearInterval(t); setGenerating(false); setDone(true); return; }
                      setReportMd(prev => prev + (prev ? '\n' : '') + lines[i]);
                      i++;
                    }, 60);
                  }}>重新生成</Button>
                )}
                <Button size="small" type="primary" icon={<Download size={12} />} disabled={!done} onClick={handleDownload}>
                  导出 MD
                </Button>
              </Space>
            </div>

            <div
              ref={containerRef}
              className="bg-white border border-slate-200 rounded-lg p-5 max-h-[60vh] overflow-y-auto"
            >
              {reportMd ? (
                <StreamingMarkdown source={reportMd} speed={0} showSkip={false} />
              ) : (
                <div className="flex items-center justify-center py-12 text-slate-400">
                  <Spin /> <span className="ml-3">正在准备数据...</span>
                </div>
              )}
            </div>

            {done && (
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Tooltip title="报告中带下划线的「附图 X · 标题」为可点击链接，点击可查看对应原始数据波形与异常区间溯源。">
                  <InfoHint />
                </Tooltip>
                <span>提示: 报告中所有「附图 X」链接均可点击,跳转到数据溯源</span>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* 数据溯源弹窗 */}
      <Modal
        open={!!traceFig}
        onCancel={() => setTraceFig(null)}
        footer={[<Button key="close" onClick={() => setTraceFig(null)}>关闭</Button>]}
        title={
          <div className="flex items-center gap-2">
            <ImageIcon size={18} className="text-primary" />
            <span>数据溯源</span>
            {traceFig && <span className="text-slate-500 text-sm font-normal ml-2">{traceFig.title}</span>}
          </div>
        }
        width={760}
      >
        {traceFig && timeseries ? (
          <TraceFigure kind={traceFig.kind} title={traceFig.title} timeseries={timeseries} />
        ) : (
          <Empty description="暂无可溯源数据" />
        )}
      </Modal>
    </>
  );
};

/** 内嵌小提示 */
const InfoHint: React.FC = () => (
  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-200 text-slate-500 text-[10px] font-bold cursor-help">i</span>
);

export default HealthReportModal;
