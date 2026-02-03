import React, { useState } from 'react';
import { 
  Table, 
  Button, 
  Input, 
  Avatar, 
  Badge, 
  Select, 
  Card
} from 'antd';
import { 
  Search, 
  Activity, 
  Zap, 
  AlertTriangle, 
  CheckCircle2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ColumnsType } from 'antd/es/table';

interface Device {
  key: string;
  id: string;
  name: string;
  model: string;
  workshop: string;
  line: string;
  category: string;
  location: string;
  status: 'running' | 'warning' | 'stopped' | 'maintenance';
  healthScore: number;
  lastMaintenance: string;
  image: string;
}

const AssetMonitor: React.FC = () => {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [filterWorkshop, setFilterWorkshop] = useState<string | null>(null);
  const [filterLine, setFilterLine] = useState<string | null>(null);

  const devices: Device[] = [
    {
      key: '1',
      id: 'CNC-001',
      name: '立式加工中心',
      model: 'Siemens 840D',
      workshop: 'A车间',
      line: '1号柔性产线',
      category: 'CNC加工单元',
      location: 'A车间 - 1号线 - 01工位',
      status: 'running',
      healthScore: 85,
      lastMaintenance: '2023-10-15',
      image: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&q=80&w=100'
    },
    {
      key: '2',
      id: 'ROBOT-03',
      name: '焊接机器人手臂',
      model: 'Kuka KR-16',
      workshop: 'A车间',
      line: '1号柔性产线',
      category: '工业机器人',
      location: 'A车间 - 1号线 - 05工位',
      status: 'warning',
      healthScore: 62,
      lastMaintenance: '2023-09-20',
      image: 'https://images.unsplash.com/photo-1565043589221-1a6fd9ae45c7?auto=format&fit=crop&q=80&w=100'
    },
    {
      key: '3',
      id: 'CONV-102',
      name: '主传送带',
      model: 'Bosch Rexroth TS2',
      workshop: 'B车间',
      line: '2号装配产线',
      category: '输送系统',
      location: 'B车间 - 2号线 - 入口',
      status: 'stopped',
      healthScore: 45,
      lastMaintenance: '2023-08-05',
      image: 'https://images.unsplash.com/photo-1535295972055-1c762f4483e5?auto=format&fit=crop&q=80&w=100'
    }
  ];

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
      dataIndex: 'name',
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
      )
    },
    {
      title: '实时状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusMap: any = {
          running: { color: 'success', text: '运行中' },
          warning: { color: 'warning', text: '警告' },
          stopped: { color: 'error', text: '停机' },
          maintenance: { color: 'default', text: '维修中' }
        };
        const config = statusMap[status] || { color: 'default', text: status };
        return <Badge status={config.color} text={config.text} />;
      }
    },
    {
      title: '健康评分',
      dataIndex: 'healthScore',
      key: 'healthScore',
      render: (score) => (
        <div className="w-24">
          <div className="flex justify-between text-xs mb-1">
            <span>评分</span>
            <span className={score < 60 ? 'text-red-500' : score < 80 ? 'text-yellow-500' : 'text-green-500'}>{score}</span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full ${score < 60 ? 'bg-red-500' : score < 80 ? 'bg-yellow-500' : 'bg-green-500'}`} 
              style={{ width: `${score}%` }}
            />
          </div>
        </div>
      )
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Button 
          type="primary" 
          ghost
          size="small"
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
      <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-slate-800">资产运行监控</h1>
           <p className="text-slate-500">实时追踪车间、产线及各单元设备的运行状态与健康评分</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-50 text-green-600 rounded-lg"><CheckCircle2 size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">在线设备</div>
              <div className="text-xl font-bold">42 / 45</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg"><AlertTriangle size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">异常告警</div>
              <div className="text-xl font-bold">3</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Activity size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">今日 OEE</div>
              <div className="text-xl font-bold">88.5%</div>
            </div>
          </div>
        </Card>
        <Card size="small" className="shadow-sm border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Zap size={20} /></div>
            <div>
              <div className="text-xs text-slate-500">当前能效</div>
              <div className="text-xl font-bold">优</div>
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
            setFilterWorkshop(value);
            setFilterLine(null);
          }}
          options={[
            { label: 'A车间', value: 'A车间' },
            { label: 'B车间', value: 'B车间' },
          ]}
        />
        <Select
          placeholder="筛选产线"
          style={{ width: 180 }}
          allowClear
          disabled={!filterWorkshop}
          value={filterLine}
          onChange={setFilterLine}
          options={
            filterWorkshop === 'A车间' 
              ? [{ label: '1号柔性产线', value: '1号柔性产线' }] 
              : filterWorkshop === 'B车间' 
              ? [{ label: '2号装配产线', value: '2号装配产线' }] 
              : []
          }
        />
      </div>

      <Table 
        columns={columns} 
        dataSource={filteredDevices} 
        pagination={{ pageSize: 10 }} 
        className="bg-surface rounded-lg shadow-sm border border-border overflow-hidden"
      />
    </div>
  );
};

export default AssetMonitor;
