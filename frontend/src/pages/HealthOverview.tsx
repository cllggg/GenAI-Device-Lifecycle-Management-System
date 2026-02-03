import React from 'react';
import { Table, Tag, Progress, Button, Row, Col, Card, Statistic } from 'antd';
import { useNavigate } from 'react-router-dom';
import { Zap, Activity, AlertTriangle, Factory } from 'lucide-react';
import type { ColumnsType } from 'antd/es/table';

interface DeviceHealth {
  key: string;
  id: string;
  name: string;
  healthScore: number;
  trend: 'up' | 'down' | 'stable';
  prediction: string;
}

const HealthOverview: React.FC = () => {
  const navigate = useNavigate();

  const lineStats = [
    { line: 'A车间 - 1号产线', avgHealth: 92, total: 12, warnings: 0 },
    { line: 'A车间 - 2号产线', avgHealth: 78, total: 15, warnings: 2 },
    { line: 'B车间 - 1号产线', avgHealth: 55, total: 10, warnings: 4 },
    { line: 'C车间 - 3号产线', avgHealth: 88, total: 8, warnings: 1 },
  ];

  const data: DeviceHealth[] = [
    { key: '1', id: 'CNC-001', name: '立式加工中心', healthScore: 85, trend: 'down', prediction: '预计 3 天内出现警告' },
    { key: '2', id: 'ROBOT-03', name: '焊接机器人', healthScore: 62, trend: 'stable', prediction: '维保已逾期' },
    { key: '3', id: 'CONV-102', name: '主传送带', healthScore: 45, trend: 'down', prediction: '即将发生严重故障' },
    { key: '4', id: 'AGV-05', name: '物流 AGV', healthScore: 98, trend: 'up', prediction: '状态良好' },
  ];

  const columns: ColumnsType<DeviceHealth> = [
    { title: '设备编号', dataIndex: 'id', key: 'id' },
    { title: '设备名称', dataIndex: 'name', key: 'name' },
    { 
      title: '健康评分', 
      dataIndex: 'healthScore', 
      key: 'healthScore',
      sorter: (a, b) => a.healthScore - b.healthScore,
      render: (score) => (
        <Progress percent={score} steps={10} strokeColor={score < 60 ? '#ff4d4f' : score < 80 ? '#faad14' : '#52c41a'} />
      )
    },
    { 
      title: '趋势', 
      dataIndex: 'trend', 
      key: 'trend',
      render: (trend) => {
        const labels = { up: '上升', down: '下降', stable: '稳定' };
        return <Tag color={trend === 'down' ? 'red' : trend === 'up' ? 'green' : 'blue'}>{labels[trend as keyof typeof labels]}</Tag>;
      }
    },
    { title: 'AI 预测建议', dataIndex: 'prediction', key: 'prediction' },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Button type="link" onClick={() => navigate(`/devices/${record.id}`)}>查看 360 报告</Button>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">健康 360 总览</h1>
        <p className="text-slate-500">全厂设备健康状态全局视图及 AI 预测分析。</p>
      </div>

      <Row gutter={[16, 16]}>
        {lineStats.map(stat => (
          <Col span={12} key={stat.line}>
            <Card className="shadow-sm border-slate-200">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                    <Zap size={20} />
                  </div>
                  <div>
                    <div className="text-sm text-slate-500">产线健康度</div>
                    <div className="font-bold text-slate-800">{stat.line}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl font-bold ${stat.avgHealth < 60 ? 'text-red-500' : stat.avgHealth < 80 ? 'text-amber-500' : 'text-green-500'}`}>
                    {stat.avgHealth}%
                  </div>
                </div>
              </div>
              <Progress 
                percent={stat.avgHealth} 
                strokeColor={stat.avgHealth < 60 ? '#ff4d4f' : stat.avgHealth < 80 ? '#faad14' : '#52c41a'} 
                showInfo={false}
              />
              <div className="mt-4 flex justify-between">
                <Statistic 
                  title="设备总数" 
                  value={stat.total} 
                  prefix={<Activity size={14} className="mr-1" />}
                  valueStyle={{ fontSize: '16px' }}
                />
                <Statistic 
                  title="异常告警" 
                  value={stat.warnings} 
                  prefix={<AlertTriangle size={14} className="mr-1 text-red-500" />}
                  valueStyle={{ fontSize: '16px', color: stat.warnings > 0 ? '#ff4d4f' : 'inherit' }}
                />
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <div className="mb-4 flex items-center gap-2 font-semibold text-slate-800">
          <Factory size={18} className="text-blue-500" />
          全厂设备健康明细
        </div>
        <Table columns={columns} dataSource={data} />
      </div>
    </div>
  );
};

export default HealthOverview;
