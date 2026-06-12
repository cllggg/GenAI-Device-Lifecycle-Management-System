import React, { useState, useMemo } from 'react';
import {
  Table, Button, Input, Avatar, Badge, Select, Card,
} from 'antd';
import {
  Search, Activity, Zap, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ColumnsType } from 'antd/es/table';
import { useDevices } from '../store/selectors';
import type { Device, DeviceStatus } from '../types';
import EmptyState from '../components/common/EmptyState';

const STATUS_MAP: Record<DeviceStatus, { color: string; text: string }> = {
  running: { color: 'success', text: '运行中' },
  warning: { color: 'warning', text: '警告' },
  stopped: { color: 'error', text: '停机' },
  maintenance: { color: 'default', text: '维修中' },
};

const AssetMonitor: React.FC = () => {
  const navigate = useNavigate();
  const devices = useDevices();
  const [searchText, setSearchText] = useState('');
  const [filterWorkshop, setFilterWorkshop] = useState<string | null>(null);
  const [filterLine, setFilterLine] = useState<string | null>(null);

  // 从真实数据派生出筛选项
  const workshopOptions = useMemo(
    () => Array.from(new Set(devices.map(d => d.workshop))).map(v => ({ label: v, value: v })),
    [devices]
  );
  const lineOptions = useMemo(() => {
    if (!filterWorkshop) return [];
    return Array.from(new Set(devices.filter(d => d.workshop === filterWorkshop).map(d => d.line)))
      .map(v => ({ label: v, value: v }));
  }, [devices, filterWorkshop]);

  // KPI 统计
  const onlineCount = devices.filter(d => d.status === 'running').length;
  const warningCount = devices.filter(d => d.status === 'warning' || d.status === 'stopped').length;
  const avgHealth = devices.length
    ? Math.round(devices.reduce((s, d) => s + d.healthScore, 0) / devices.length)
    : 0;

  const filteredDevices = devices.filter(device => {
    const matchWorkshop = !filterWorkshop || device.workshop === filterWorkshop;
    const matchLine = !filterLine || device.line === filterLine;
    const matchSearch = !searchText ||
      device.name.toLowerCase().includes(searchText.toLowerCase()) ||
      device.id.toLowerCase().includes(searchText.toLowerCase());
    return matchWorkshop && matchLine && matchSearch;
  });

  const columns: ColumnsType<Device> = [
    {
      title: '设备信息',
      key: 'name',
      render: (_, record) => (
        <div className="flex items-center gap-4">
          <Avatar shape="square" size={48} src={record.image} />
          <div>
            <div className="font-medium text-slate-800">{record.name}</div>
            <div className="text-xs text-slate-500 font-mono">{record.id}</div>
          </div>
        </div>
      ),
    },
    {
      title: '所属位置',
      key: 'location',
      render: (_, record) => (
        <div>
          <div className="text-sm text-slate-700">{record.workshop} / {record.line}</div>
          <div className="text-xs text-slate-400">{record.location}</div>
        </div>
      ),
    },
    {
      title: '型号',
      dataIndex: 'model',
      key: 'model',
      render: text => <span className="text-slate-600 font-mono text-xs">{text}</span>,
    },
    {
      title: '实时状态',
      key: 'status',
      render: (_, record) => {
        const config = STATUS_MAP[record.status];
        return <Badge status={config.color as 'default' | 'processing' | 'success' | 'error' | 'warning'} text={config.text} />;
      },
    },
    {
      title: '健康评分',
      key: 'healthScore',
      sorter: (a, b) => a.healthScore - b.healthScore,
      render: (_, record) => (
        <div className="w-24">
          <div className="flex justify-between text-xs mb-1">
            <span>评分</span>
            <span className={record.healthScore < 60 ? 'text-red-500' : record.healthScore < 80 ? 'text-yellow-500' : 'text-green-500'}>
              {record.healthScore}
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${record.healthScore < 60 ? 'bg-red-500' : record.healthScore < 80 ? 'bg-yellow-500' : 'bg-green-500'}`}
              style={{ width: `${record.healthScore}%` }}
            />
          </div>
        </div>
      ),
    },
    {
      title: 'AI 预测',
      key: 'prediction',
      render: (_, record) => record.prediction
        ? <span className="text-xs text-slate-500">{record.prediction}</span>
        : <span className="text-xs text-slate-300">-</span>,
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Button
          type="primary" ghost size="small"
          icon={<Activity size={14} />}
          onClick={() => navigate(`/devices/${record.id}`)}
        >
          查看 360 监控
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">资产运行监控</h1>
        <p className="text-slate-500">实时追踪车间、产线及各单元设备的运行状态与健康评分</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 text-green-600 rounded-lg"><CheckCircle2 size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">在线设备</div>
              <div className="text-xl font-bold">{onlineCount} / {devices.length}</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg"><AlertTriangle size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">异常告警</div>
              <div className="text-xl font-bold">{warningCount}</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Activity size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">平均健康度</div>
              <div className="text-xl font-bold">{avgHealth}%</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Zap size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">当前能效</div>
              <div className="text-xl font-bold">{avgHealth > 85 ? '优' : avgHealth > 70 ? '良' : '差'}</div>
            </div>
          </div>
        </Card>
      </div>

      <div className="bg-surface rounded-lg p-4 shadow-sm border border-border flex flex-wrap gap-4 items-center">
        <Input
          prefix={<Search size={18} className="text-slate-400" />}
          placeholder="搜索设备名称或编号..."
          className="max-w-xs"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
        />
        <Select
          placeholder="筛选车间"
          style={{ width: 150 }}
          allowClear
          onChange={(value) => {
            setFilterWorkshop(value ?? null);
            setFilterLine(null);
          }}
          options={workshopOptions}
        />
        <Select
          placeholder="筛选产线"
          style={{ width: 180 }}
          allowClear
          disabled={!filterWorkshop}
          value={filterLine}
          onChange={(value) => setFilterLine(value ?? null)}
          options={lineOptions}
        />
        <span className="text-xs text-slate-400 ml-auto">
          共 <b className="text-slate-700">{filteredDevices.length}</b> 台设备
        </span>
      </div>

      <div className="bg-surface rounded-lg shadow-sm border border-border overflow-hidden">
        {filteredDevices.length > 0 ? (
          <Table
            columns={columns}
            dataSource={filteredDevices}
            rowKey="id"
            pagination={{ pageSize: 10 }}
          />
        ) : (
          <EmptyState
            description="未找到匹配的设备"
            action={<Button type="link" onClick={() => { setSearchText(''); setFilterWorkshop(null); setFilterLine(null); }}>清除筛选</Button>}
          />
        )}
      </div>
    </div>
  );
};

export default AssetMonitor;
