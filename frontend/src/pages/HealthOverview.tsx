import React, { useMemo } from 'react';
import { Card, Progress, Badge, Tag, Space } from 'antd';
import { TrendingUp, TrendingDown, Minus, Heart, Calendar, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDevices } from '../store';
import type { Device } from '../types';
import EmptyState from '../components/common/EmptyState';
import ReactECharts from 'echarts-for-react';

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

const DeviceHealthCard: React.FC<{ device: Device; onClick?: () => void }> = ({ device, onClick }) => {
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
        <Badge status={badge.status as any} text={badge.text} />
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
      </div>
    </Card>
  );
};

const HealthOverview: React.FC = () => {
  const devices = useDevices();
  const navigate = useNavigate();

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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">健康度总览</h1>
        <p className="text-slate-500">基于多源传感数据的设备健康评分与趋势分析</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card size="small"><div className="text-xs text-slate-500">平均健康度</div><div className="text-2xl font-bold text-blue-600">{avg}%</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">健康</div><div className="text-2xl font-bold text-green-600">{stats.healthy.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">亚健康</div><div className="text-2xl font-bold text-amber-500">{stats.warning.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">需关注</div><div className="text-2xl font-bold text-red-500">{stats.critical.length}</div></Card>
        <Card size="small"><div className="text-xs text-slate-500">下降趋势</div><div className="text-2xl font-bold text-purple-500">{stats.declining.length}</div></Card>
      </div>

      {devices.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {devices.map(d => <DeviceHealthCard key={d.id} device={d} onClick={() => navigate(`/devices/${d.id}`)} />)}
        </div>
      ) : (
        <EmptyState description="暂无设备健康数据" />
      )}
    </div>
  );
};

export default HealthOverview;
