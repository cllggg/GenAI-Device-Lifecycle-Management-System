import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Activity, AlertTriangle, CheckCircle, Clock, Zap, Flame, Timer, Wrench, ArrowRight } from 'lucide-react';
import StatCard from '../components/StatCard';
import RealTimeChart from '../components/RealTimeChart';
// P11-3: 3D 场景按需加载 (three.js 体积 1MB+, 首屏不必要)
// UnifiedScene3D 仅在用户滚动到该区域时才请求, 减少首屏 JS
const UnifiedScene3D = lazy(() => import('../components/three/UnifiedScene3D'));
import { Tag, Table, Button, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import { useAlerts, useDevices, useWorkOrders, useStore } from '../store/selectors';
import { useCurrentUser } from '../hooks/useAuth';
import { useDashboardKpis } from '../hooks/useDashboardKpis';
import type { AlertItem } from '../types';
import { ALERT_LEVEL_COLOR, ALERT_LEVEL_LABEL, ALERT_LEVEL_LABEL_EN } from '../constants/alertLevel';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const auth = useCurrentUser();
  const store = useStore();
  const alerts = useAlerts();
  const devices = useDevices();
  const workOrders = useWorkOrders();
  const [chartData, setChartData] = useState<number[]>([]);
  const [ignoredAlerts, setIgnoredAlerts] = useState<Set<string>>(new Set());

  // 基于真实设备 + 实时指标生成逼真的负载曲线
  useEffect(() => {
    const cnc = devices.find(d => d.id === 'CNC-001');
    if (!cnc) return;
    const baseLoad = cnc.realtime?.load ?? 70;
    // 每 200ms 模拟一次采样，加入轻噪
    const interval = setInterval(() => {
      setChartData(prev => {
        const noise = (Math.random() - 0.5) * 6;
        const trend = Math.sin(Date.now() / 8000) * 4;
        const drift = (Date.now() / 60000) % 2 === 0 ? 0.2 : -0.15;
        const newData = [...prev, baseLoad + noise + trend + drift];
        if (newData.length > 50) newData.shift();
        return newData;
      });
    }, 200);
    return () => clearInterval(interval);
  }, [devices]);

  const alertColumns: ColumnsType<AlertItem> = [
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
      render: (level: AlertItem['level']) => (
        <Tag color={ALERT_LEVEL_COLOR[level]}>
          {ALERT_LEVEL_LABEL[level] || ALERT_LEVEL_LABEL_EN[level]}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => {
        if (ignoredAlerts.has(record.key)) {
          return <span className="text-xs text-slate-400">已忽略</span>;
        }
        // 已派工的告警显示工单跳转按钮
        if (record.workOrderKey) {
          return (
            <div className="flex gap-1">
              <Button size="small" type="default" onClick={() => navigate(`/work-orders`)}>
                <span className="text-green-600">✓ 工单已派 {record.workOrderKey}</span>
              </Button>
            </div>
          );
        }
        return (
          <div className="flex gap-1">
            <Button
              size="small"
              type="primary"
              onClick={() => {
                // P2-3 全链路联动：直接在 store 中创建工单并反向关联告警
                const newOrder = store.createWorkOrderFromAlert(record.key, {
                  type: 'repair',
                  priority: record.level === 'critical' ? 'high' : 'medium',
                  description: `【由告警 ${record.key} 触发】${record.message}`,
                  creator: auth?.username || '当前用户',
                });
                if (newOrder) {
                  message.success(`已由告警 ${record.key} 自动创建工单 ${newOrder.id}`);
                  navigate('/work-orders');
                } else {
                  // 兜底走 URL 预填
                  navigate(`/work-orders?device=${record.device}&alert=${record.key}&msg=${encodeURIComponent(record.message)}`);
                }
              }}
            >
              一键派工
            </Button>
            <Button
              size="small"
              type="text"
              onClick={() => setIgnoredAlerts(prev => new Set(prev).add(record.key))}
            >
              忽略
            </Button>
          </div>
        );
      },
    },
  ];

  // 派生 KPI (P-rev 2.7: 集中到 useDashboardKpis hook)
  const {
    onlineCount, warningCount, avgHealth, stoppedCount,
    criticalAlerts, activeAlerts, downtimeLoss,
    pendingUrgentOrders, inProgressOrders, totalPowerKw,
  } = useDashboardKpis(devices, alerts, workOrders);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">
            {auth?.role === 'admin' ? '生产作战总览' :
             auth?.role === 'operator' ? '我的工作台' :
             '运维监控中心'}
          </h2>
          <p className="text-slate-500">
            {auth ? `欢迎，${auth.name}` : '车间状态实时监控'}
            {auth?.role === 'admin' && ' · 全局视角'}
            {auth?.role === 'operator' && ' · 现场视角'}
            {auth?.role === 'engineer' && ' · 技术视角'}
          </p>
        </div>
        <div className="flex gap-2">
          {auth?.role && (
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2 ${
                auth.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                auth.role === 'operator' ? 'bg-amber-100 text-amber-700' :
                'bg-blue-100 text-blue-700'
              }`}
              aria-label={`当前角色：${auth.role === 'admin' ? '管理员' : auth.role === 'operator' ? '操作员' : '工程师'}`}
            >
              <span className={`w-2 h-2 rounded-full ${
                auth.role === 'admin' ? 'bg-purple-500' :
                auth.role === 'operator' ? 'bg-amber-500' :
                'bg-blue-500'
              }`} aria-hidden="true"></span>
              {auth.role === 'admin' ? '管理员视图' : auth.role === 'operator' ? '操作员视图' : '工程师视图'}
            </span>
          )}
        </div>
      </div>

      {/* ===== 角色化快捷操作 ===== */}
      {auth?.role === 'operator' && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-amber-900 mb-3 flex items-center gap-2">
            <Wrench size={16} />
            现场操作快捷入口
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Button block size="large" onClick={() => navigate('/inspection')}>📋 我的点检任务</Button>
            <Button block size="large" onClick={() => navigate('/asset-monitor')}>🔍 设备扫码巡检</Button>
            <Button block size="large" onClick={() => navigate('/chat')}>🤖 语音报修 AI</Button>
            <Button block size="large" onClick={() => navigate('/knowledge-base')}>📖 故障速查</Button>
          </div>
        </div>
      )}

      {/* ===== 现场作战条：四块红黄绿一目了然 ===== */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" role="region" aria-label="关键指标概览">
        <button
          onClick={() => {
            const el = document.getElementById('alert-table');
            el?.scrollIntoView({ behavior: 'smooth' });
            el?.focus();
          }}
          className="text-left bg-gradient-to-br from-red-50 to-red-100 border border-red-200 rounded-xl p-4 hover:shadow-md transition-shadow"
          aria-label={`紧急告警 ${criticalAlerts} 条，活跃告警共 ${activeAlerts.length} 条，点击查看告警列表`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-red-700">
              <Flame size={18} className={criticalAlerts > 0 ? 'animate-pulse' : ''} aria-hidden="true" />
              <span className="text-sm font-bold">紧急告警</span>
            </div>
            <ArrowRight size={14} className="text-red-400" aria-hidden="true" />
          </div>
          <div className="text-3xl font-black text-red-700" aria-hidden="true">
            {criticalAlerts}<span className="text-base text-red-500 font-medium ml-1">条紧急</span>
          </div>
          <div className="text-xs text-red-600 mt-1" aria-hidden="true">活跃告警 {activeAlerts.length} 条 · 待处理</div>
        </button>

        <div className="text-left bg-gradient-to-br from-amber-50 to-amber-100 border border-amber-200 rounded-xl p-4" role="status" aria-label={`今日停机损失 ${Math.round(downtimeLoss).toLocaleString()} 元，${stoppedCount} 台设备停机中`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-amber-700">
              <Timer size={18} aria-hidden="true" />
              <span className="text-sm font-bold">停机损失 (今日)</span>
            </div>
          </div>
          <div className="text-3xl font-black text-amber-700" aria-hidden="true">
            ¥{Math.round(downtimeLoss).toLocaleString()}
          </div>
          <div className="text-xs text-amber-600 mt-1" aria-hidden="true">{stoppedCount} 台设备停机中</div>
        </div>

        <div className="text-left bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-xl p-4" role="status" aria-label={`待派工单 ${workOrders.filter(o => o.status === 'pending').length} 单，紧急 ${pendingUrgentOrders} 单，进行中 ${inProgressOrders} 单`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-blue-700">
              <Wrench size={18} aria-hidden="true" />
              <span className="text-sm font-bold">待派工单</span>
            </div>
            <button
              onClick={() => navigate('/work-orders')}
              className="text-xs text-blue-600 hover:underline"
              aria-label="查看工单列表"
            >
              查看 →
            </button>
          </div>
          <div className="text-3xl font-black text-blue-700" aria-hidden="true">
            {pendingUrgentOrders}<span className="text-base text-blue-500 font-medium ml-1">紧急</span>
            <span className="text-base text-slate-500 font-normal ml-2">/ {workOrders.filter(o => o.status === 'pending').length} 待处理</span>
          </div>
          <div className="text-xs text-blue-600 mt-1" aria-hidden="true">进行中 {inProgressOrders} 单</div>
        </div>

        <div className="text-left bg-gradient-to-br from-emerald-50 to-emerald-100 border border-emerald-200 rounded-xl p-4" role="status" aria-label={`实时能效 ${totalPowerKw.toFixed(1)} 千瓦，${devices.length} 台设备在线`}>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-emerald-700">
              <Zap size={18} aria-hidden="true" />
              <span className="text-sm font-bold">实时能效</span>
            </div>
          </div>
          <div className="text-3xl font-black text-emerald-700" aria-hidden="true">
            {totalPowerKw.toFixed(1)}<span className="text-base text-emerald-500 font-medium ml-1">kW</span>
          </div>
          <div className="text-xs text-emerald-600 mt-1" aria-hidden="true">{devices.length} 台设备在线</div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="OEE (综合设备效率)"
          value={`${avgHealth}%`}
          trend={2.5}
          icon={<Activity size={24} />}
          color="primary"
        />
        <StatCard
          title="可用设备"
          value={`${onlineCount} / ${devices.length}`}
          trend={1.2}
          icon={<CheckCircle size={24} />}
          color="success"
        />
        <StatCard
          title="异常告警"
          value={String(warningCount)}
          trend={-0.5}
          icon={<AlertTriangle size={24} />}
          color="warning"
        />
        <StatCard
          title="关键预警"
          value={String(criticalAlerts)}
          trend={0.1}
          icon={<Clock size={24} />}
          color="secondary"
        />
      </div>

      {/* 车间 3D 全景 (P6-1 统一: 健康/状态/告警 三维可切换) */}
      <Suspense fallback={<div className="h-[480px] flex items-center justify-center bg-slate-50 rounded-xl text-slate-400">3D 场景加载中...</div>}>
        <UnifiedScene3D />
      </Suspense>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real-time Alerts (1/3 width) */}
        <section
          id="alert-table"
          tabIndex={-1}
          aria-labelledby="alert-table-title"
          aria-live="polite"
          aria-atomic="false"
          className="bg-surface rounded-lg shadow-sm border border-border flex flex-col h-[400px] focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <div className="p-4 border-b border-border flex justify-between items-center">
            <h3 id="alert-table-title" className="font-semibold text-slate-800 flex items-center gap-2">
              <AlertTriangle size={18} className="text-warning" aria-hidden="true" />
              实时活动警报
            </h3>
            <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold" aria-label={`共 ${alerts.filter(a => !ignoredAlerts.has(a.key)).length} 条警报`}>
              {alerts.filter(a => !ignoredAlerts.has(a.key)).length} 条警报
            </span>
          </div>
          <div className="flex-1 overflow-auto">
            {alerts.length > 0 ? (
              <Table
                columns={alertColumns}
                dataSource={alerts}
                pagination={false}
                size="small"
                rowKey="key"
                aria-label="实时活动告警列表"
              />
            ) : (
              <div className="p-8 text-center text-slate-400 text-sm" role="status">暂无警报，一切正常 ✅</div>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" role="region" aria-label="实时趋势图表">
        <RealTimeChart
          title="主轴负载监控 (CNC-001)"
          data={chartData}
          color="#2563EB"
          thresholds={[
            { value: 90, label: '高负载预警', color: '#EF4444' },
            { value: 75, label: '正常上限', color: '#F59E0B' },
          ]}
          unit="%"
        />
        <RealTimeChart
          title="车间实时总功率"
          data={chartData.map(v => v * 0.3 + 18)}
          color="#06B6D4"
          unit="kW"
          thresholds={[
            { value: 45, label: '功率上限', color: '#EF4444' },
          ]}
        />
      </div>
    </div>
  );
};

export default Dashboard;
