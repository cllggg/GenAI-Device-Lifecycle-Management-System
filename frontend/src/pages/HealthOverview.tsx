import React, { useMemo, useState } from 'react';
import { Card, Progress, Badge, Button, Tooltip } from 'antd';
import { TrendingUp, TrendingDown, Minus, Heart, Sparkles, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDevices } from '../store/selectors';
import type { Device } from '../types';
import EmptyState from '../components/common/EmptyState';
import StreamingMarkdown from '../components/StreamingMarkdown';
import HealthReportModal from '../components/HealthReportModal';
import { generateTimeSeries } from '../mocks/timeseries';

const TREND_ICONS = {
  up: { Icon: TrendingUp, color: 'text-green-500', label: '上升' },
  down: { Icon: TrendingDown, color: 'text-red-500', label: '下降' },
  stable: { Icon: Minus, color: 'text-slate-400', label: '平稳' },
};

const STATUS_BADGE = {
  running: { status: 'success', text: '运行中' },
  warning: { status: 'warning', text: '警告' },
  stopped: { status: 'error', text: '停机' },
  maintenance: { status: 'default', text: '维修中' },
} as const;

const DeviceHealthCard: React.FC<{ device: Device; onClick?: () => void; onReport?: () => void }> = ({ device, onClick, onReport }) => {
  const { Icon: TrendIcon, color, label } = TREND_ICONS[device.healthTrend];
  const badge = STATUS_BADGE[device.status];
  const isHealthy = device.healthScore >= 80;
  return (
    <Card
      size="small"
      className={`hover:shadow-md transition-shadow cursor-pointer ${isHealthy ? '' : 'border-amber-300'}`}
      onClick={onClick}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="relative">
          <div className={`p-2 rounded-lg ${isHealthy ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>
            <Heart size={20} fill="currentColor" />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-slate-800 truncate">{device.name}</div>
          <div className="text-xs text-slate-500 font-mono">{device.id}</div>
        </div>
        <Badge status={badge.status as 'default' | 'processing' | 'success' | 'error' | 'warning'} text={badge.text} />
      </div>
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-slate-500">健康评分</span>
          <span className={`font-bold ${
            device.healthScore >= 80 ? 'text-green-600' : device.healthScore >= 60 ? 'text-amber-600' : 'text-red-600'
          }`}>{device.healthScore}</span>
        </div>
        <Progress
          percent={device.healthScore}
          showInfo={false}
          strokeColor={device.healthScore >= 80 ? '#10B981' : device.healthScore >= 60 ? '#F59E0B' : '#EF4444'}
          size="small"
        />
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-500 flex items-center gap-1">
            <TrendIcon size={12} className={color} /> {label}
          </span>
          <span className="text-slate-400">上次保养: {device.lastMaintenance}</span>
        </div>
        {device.prediction && (
          <div className="text-xs text-slate-500 bg-slate-50 p-2 rounded mt-2 border border-slate-100">
            {device.prediction}
          </div>
        )}
        {onReport && (
          <Tooltip title="生成 24h 深度 AI 体检报告，支持附图点击溯源">
            <Button
              size="small"
              type="primary"
              ghost
              block
              icon={<Sparkles size={12} />}
              className="mt-2"
              onClick={(e) => { e.stopPropagation(); onReport(); }}
            >
              生成 AI 体检报告
            </Button>
          </Tooltip>
        )}
      </div>
    </Card>
  );
};

const HealthOverview: React.FC = () => {
  const devices = useDevices();
  const navigate = useNavigate();
  const [aiReport, setAiReport] = useState('');
  const [reportDevice, setReportDevice] = useState<Device | null>(null);
  const reportTimeseries = useMemo(() => {
    if (!reportDevice) return undefined;
    const base = reportDevice.realtime ?? { vibration: 2.0, temperature: 50, load: 50, current: 10 };
    const seed = reportDevice.id.charCodeAt(0) || 42;
    return {
      vibration: generateTimeSeries({ count: 144, base: base.vibration, jitter: 0.8, amplitude: 0.5, seed }),
      temperature: generateTimeSeries({ count: 144, base: base.temperature, jitter: 5, amplitude: 3, seed: seed + 1 }),
      load: generateTimeSeries({ count: 144, base: base.load, jitter: 15, amplitude: 8, seed: seed + 2 }),
      current: generateTimeSeries({ count: 144, base: base.current, jitter: 3, amplitude: 1.5, seed: seed + 3 }),
    };
  }, [reportDevice]);

  const stats = useMemo(() => {
    const healthy = devices.filter(d => d.healthScore >= 80);
    const warning = devices.filter(d => d.healthScore >= 60 && d.healthScore < 80);
    const critical = devices.filter(d => d.healthScore < 60);
    const declining = devices.filter(d => d.healthTrend === 'down');
    return { healthy, warning, critical, declining, total: devices.length };
  }, [devices]);

  const avg = devices.length
    ? Math.round(devices.reduce((s, d) => s + d.healthScore, 0) / devices.length)
    : 0;

  // 一键生成车间整体 AI 健康简报
  const handleGenerateSummary = () => {
    const criticalList = stats.critical.map(d => d.id).join('、');
    const warningList = stats.warning.map(d => d.id).join('、');
    const decliningList = stats.declining.map(d => d.id).join('、');
    const lines: string[] = [];
    lines.push(`# 车间整体健康简报 (${new Date().toLocaleString('zh-CN')})`);
    lines.push('');
    lines.push('> **整体状态**: ' + (stats.critical.length > 0 ? '需立即介入' : stats.warning.length > 0 ? '需关注' : '运行良好') + `  |  **平均分**: ${avg}`);
    lines.push('');
    lines.push('## 1. 健康度分布');
    lines.push(`- 健康设备: **${stats.healthy.length}** 台`);
    lines.push(`- 亚健康设备: **${stats.warning.length}** 台${warningList ? ` (${warningList})` : ''}`);
    lines.push(`- 高风险设备: **${stats.critical.length}** 台${criticalList ? ` (${criticalList})` : ''}`);
    lines.push('');
    lines.push('## 2. 趋势预警');
    if (stats.declining.length > 0) {
      lines.push(`- 检测到 **${stats.declining.length}** 台设备健康分处于下降通道: ${decliningList}`);
      lines.push('- 建议 72 小时内安排一次专项点检, 重点关注振动、温度趋势。');
    } else {
      lines.push('- 当前所有设备健康趋势稳定, 未发现持续下降通道。');
    }
    lines.push('');
    lines.push('## 3. AI 建议');
    if (stats.critical.length > 0) {
      lines.push(`- **立即**: 对 ${criticalList} 安排紧急停机检修, 同时下发备件预领。`);
    }
    if (stats.warning.length > 0) {
      lines.push(`- **本周内**: 为 ${warningList} 安排预防性维护工单, 优先解决主轴/液压相关隐患。`);
    }
    if (stats.critical.length === 0 && stats.warning.length === 0) {
      lines.push('- 维持当前巡检节奏, 可在 2 周后开展一次综合评估。');
    }
    lines.push('');
    lines.push('## 4. 数据引用');
    lines.push(`- 本次分析基于 ${stats.total} 台设备的最新健康评分与近 24h 趋势数据。`);
    setAiReport(lines.join('\n'));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">健康度总览</h1>
          <p className="text-slate-500">基于多源传感数据的设备健康评分与趋势分析</p>
        </div>
        <Button type="primary" icon={<Sparkles size={16} />} onClick={handleGenerateSummary}>
          一键生成 AI 健康简报
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card size="small"><div className="text-xs text-slate-500">平均健康度</div><div className="text-2xl font-bold text-blue-600">{avg}%</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">健康</div><div className="text-2xl font-bold text-green-600">{stats.healthy.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">亚健康</div><div className="text-2xl font-bold text-amber-500">{stats.warning.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">需关注</div><div className="text-2xl font-bold text-red-500">{stats.critical.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">下降趋势</div><div className="text-2xl font-bold text-purple-500">{stats.declining.length}</div></Card>
      </div>

      {aiReport && (
        <Card
          title={<span className="flex items-center gap-2 text-primary"><Sparkles size={18} /> AI 车间健康简报</span>}
          extra={
            <Button size="small" icon={<RefreshCw size={12} />} onClick={handleGenerateSummary}>
              重新生成
            </Button>
          }
          className="shadow-sm"
        >
          <div className="bg-slate-50 rounded-lg p-4 text-slate-700">
            <StreamingMarkdown source={aiReport} speed={12} showSkip />
          </div>
        </Card>
      )}

      {devices.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {devices.map(d => (
            <DeviceHealthCard
              key={d.id}
              device={d}
              onClick={() => navigate(`/devices/${d.id}`)}
              onReport={() => setReportDevice(d)}
            />
          ))}
        </div>
      ) : (
        <EmptyState description="暂无设备健康数据" />
      )}

      <HealthReportModal
        device={reportDevice}
        open={!!reportDevice}
        onClose={() => setReportDevice(null)}
        timeseries={reportTimeseries}
      />
    </div>
  );
};

export default HealthOverview;
