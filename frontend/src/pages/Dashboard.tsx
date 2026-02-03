import React, { useState, useEffect } from 'react';
import { Activity, AlertTriangle, CheckCircle, Clock, Zap, Box } from 'lucide-react';
import StatCard from '../components/StatCard';
import RealTimeChart from '../components/RealTimeChart';
import { Tag, Table, Button } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { motion } from 'framer-motion';

interface Alert {
  key: string;
  time: string;
  device: string;
  message: string;
  level: 'critical' | 'warning' | 'info';
}

import { useNavigate } from 'react-router-dom';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [chartData, setChartData] = useState<number[]>([]);

  // Simulate real-time data update
  useEffect(() => {
    const interval = setInterval(() => {
      setChartData(prev => {
        const newData = [...prev, Math.random() * 20 + 40]; // Fluctuating around 50
        if (newData.length > 50) newData.shift();
        return newData;
      });
    }, 200); // 5 times per second as per design spec
    return () => clearInterval(interval);
  }, []);

  const alertColumns: ColumnsType<Alert> = [
    {
      title: '时间',
      dataIndex: 'time',
      key: 'time',
      render: (text) => <span className="text-slate-500 font-mono text-xs">{text}</span>,
    },
    {
      title: '设备',
      dataIndex: 'device',
      key: 'device',
      render: (text) => <span className="font-medium text-slate-700">{text}</span>,
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
    },
    {
      title: '级别',
      dataIndex: 'level',
      key: 'level',
      render: (level) => {
        const colors: Record<string, string> = {
          critical: 'error',
          warning: 'warning',
          info: 'processing',
        };
        const levelLabels: Record<string, string> = {
          critical: '紧急',
          warning: '警告',
          info: '提示',
        };
        return <Tag color={colors[level]}>{levelLabels[level] || level.toUpperCase()}</Tag>;
      },
    },
  ];

  const alerts: Alert[] = [
    { key: '1', time: '10:23:45', device: 'CNC-001', message: '主轴过热 > 85°C', level: 'critical' },
    { key: '2', time: '10:21:12', device: 'Robot-Arm-03', message: '2号关节扭矩预警', level: 'warning' },
    { key: '3', time: '10:15:00', device: 'Conveyor-02', message: '节拍时间增加', level: 'info' },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">生产概览</h1>
          <p className="text-slate-500">车间状态实时监控</p>
        </div>
        <div className="flex gap-2">
           <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2">
             <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
             系统正常
           </span>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="OEE (综合设备效率)" 
          value="85.4%" 
          trend={2.5} 
          icon={<Activity size={24} />} 
          color="primary"
        />
        <StatCard 
          title="可用性" 
          value="92.1%" 
          trend={1.2} 
          icon={<Clock size={24} />} 
          color="success"
        />
        <StatCard 
          title="性能指数" 
          value="88.7%" 
          trend={-0.5} 
          icon={<Activity size={24} />} 
          color="warning"
        />
        <StatCard 
          title="良品率" 
          value="99.2%" 
          trend={0.1} 
          icon={<CheckCircle size={24} />} 
          color="secondary"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 3D Workshop Layout (2/3 width) */}
        <div className="lg:col-span-2 bg-slate-900 rounded-lg overflow-hidden relative shadow-lg min-h-[400px] group border border-white/5">
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&q=80')] bg-cover bg-center opacity-20 group-hover:opacity-25 transition-opacity duration-700 scale-110 group-hover:scale-100"></div>
          
          {/* Virtual Grid Overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px]"></div>

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative w-full h-full p-12">
              {/* Workshop Title */}
              <div className="absolute top-6 left-1/2 -translate-x-1/2 text-center">
                <h3 className="text-cyan-400 font-mono text-xs tracking-[0.3em] uppercase mb-1">A-03 车间区域</h3>
                <div className="h-px w-32 bg-gradient-to-r from-transparent via-cyan-500 to-transparent"></div>
              </div>

              {/* Interactive Device Nodes */}
              {/* CNC-001 (Critical Alert) */}
              <motion.div 
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute top-1/4 left-1/4 cursor-pointer"
                onClick={() => navigate('/devices/CNC-001')}
              >
                <div className="relative">
                  <div className="absolute -inset-4 bg-red-500/20 rounded-full animate-ping"></div>
                  <div className="w-4 h-4 bg-red-500 rounded-sm shadow-[0_0_15px_rgba(239,68,68,0.8)] border border-white/20"></div>
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-md px-2 py-1 rounded border border-red-500/50 text-[10px] text-white whitespace-nowrap">
                    CNC-001 <span className="text-red-400 font-bold ml-1">故障</span>
                  </div>
                </div>
              </motion.div>

              {/* Robot-03 (Warning) */}
              <motion.div 
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="absolute top-1/2 left-2/3 cursor-pointer"
              >
                <div className="relative">
                  <div className="w-4 h-4 bg-amber-500 rounded-sm shadow-[0_0_15px_rgba(245,158,11,0.6)] border border-white/20"></div>
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur-md px-2 py-1 rounded border border-amber-500/50 text-[10px] text-white whitespace-nowrap">
                    ROBOT-03 <span className="text-amber-400 font-bold ml-1">警告</span>
                  </div>
                </div>
              </motion.div>

              {/* Normal Devices */}
              {[
                { t: '20%', l: '60%' }, { t: '70%', l: '20%' }, { t: '80%', l: '80%' }, { t: '40%', l: '40%' }
              ].map((pos, idx) => (
                <div key={idx} className="absolute w-3 h-3 bg-cyan-500/40 rounded-sm border border-cyan-500/30" style={{ top: pos.t, left: pos.l }}></div>
              ))}
            </div>
          </div>

          <div className="absolute top-6 right-6 flex flex-col gap-3 z-10">
            <Button 
              type="primary" 
              icon={<Box size={16} />}
              className="bg-primary/80 backdrop-blur border-none hover:bg-primary"
              onClick={() => navigate('/devices/CNC-001')}
            >
              沉浸式数字孪生
            </Button>
            <div className="bg-black/40 backdrop-blur p-3 rounded-lg border border-white/10 text-white text-xs">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>车间 A-03 运行正常</span>
              </div>
              <div className="text-slate-400">当前活跃设备: 12 / 14</div>
            </div>
          </div>
          
          {/* Overlay Status */}
          <div className="absolute top-4 left-4 flex gap-4 z-10">
             <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded border border-white/10 text-white text-[10px] flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                在线设备: <span className="text-green-400 font-bold">124</span> / 128
             </div>
             <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded border border-white/10 text-white text-[10px] flex items-center gap-2">
                <Zap size={10} className="text-yellow-400" />
                当前功耗: <span className="text-yellow-400 font-bold">450.2</span> kW
             </div>
          </div>
        </div>

        {/* Real-time Alerts (1/3 width) */}
        <div className="bg-surface rounded-lg shadow-sm border border-border flex flex-col h-[400px]">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h3 className="font-semibold text-slate-800 flex items-center gap-2">
              <AlertTriangle size={18} className="text-warning" />
              实时活动警报
            </h3>
            <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">3 条新警报</span>
          </div>
          <div className="flex-1 overflow-auto">
            <Table 
              columns={alertColumns} 
              dataSource={alerts} 
              pagination={false} 
              size="small" 
              showHeader={false}
            />
          </div>
        </div>
      </div>

      {/* Bottom Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RealTimeChart 
          title="主轴负载监控 (CNC-001)" 
          data={chartData} 
          color="#2563EB"
        />
        <RealTimeChart 
          title="B 线 - 实时功耗监控" 
          data={chartData.map(v => v * 1.5)} 
          color="#06B6D4"
        />
      </div>
    </div>
  );
};

export default Dashboard;
