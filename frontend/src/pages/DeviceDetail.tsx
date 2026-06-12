import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Tabs, Button } from 'antd';
import { X, Activity, Gauge, Sliders } from 'lucide-react';
import SelfTuningPanel from '../components/SelfTuningPanel';
import { useDevices } from '../store/selectors';
// P11-3: DeviceTwin 仅在用户点击"3D"时才动态加载
import { preloadMachineModel } from '../components/three/modelCache';
const DeviceTwin = lazy(() => import('../components/three/DeviceTwin'));
import { DeviceHeader } from './DeviceDetail/DeviceHeader';
import { Health360Tab } from './DeviceDetail/Health360Tab';
import { TREND_OPTION } from './DeviceDetail/chartOptions';
import { MonitoringTab } from './DeviceDetail/MonitoringTab';
import { BomTab } from './DeviceDetail/BomTab';
import { HEALTH_DIM_LABELS, getHealthStatus } from './DeviceDetail/utils';
import { buildHealthReport, pickWorstDim } from './DeviceDetail/reportBuilder';

type HealthDimKey = keyof typeof HEALTH_DIM_LABELS;
type HealthDims = Record<HealthDimKey, number>;

const DeviceDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const devices = useDevices();
  const currentDevice = devices.find(d => d.id === id);
  const [activeTab, setActiveTab] = useState('health');

  // 提前预加载 glTF 模型 (若存在)
  useEffect(() => { preloadMachineModel('/models/cnc-machine.glb'); }, []);
  const [reportSource, setReportSource] = useState('');
  const [show3DTwin, setShow3DTwin] = useState(false);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);

  // Mock Real-time Data - 基于真实设备实时指标 + 轻微扰动
  const [vibrationData, setVibrationData] = useState<number[]>([]);
  const [temperatureData, setTemperatureData] = useState<number[]>([]);
  const [currentData, setCurrentData] = useState<number[]>([]);

  useEffect(() => {
    if (!currentDevice) return;
    const baseV = currentDevice.realtime?.vibration ?? 4.0;
    const baseT = currentDevice.realtime?.temperature ?? 70;
    const baseC = currentDevice.realtime?.current ?? 25;
    // 初始填充 30 个点，平滑过渡
    const seed = (base: number, n: number, jitter: number) =>
      Array.from({ length: n }, () => base + (Math.random() - 0.5) * jitter);
    /* eslint-disable react-hooks/set-state-in-effect -- 故意: 启动模拟数据流 (种子+定时器) */
    setVibrationData(seed(baseV, 30, 0.6));
    setTemperatureData(seed(baseT, 30, 1.2));
    setCurrentData(seed(baseC, 30, 2.0));

    const interval = setInterval(() => {
      setVibrationData(prev => {
        const last = prev[prev.length - 1] ?? baseV;
        const next = last * 0.85 + baseV * 0.15 + (Math.random() - 0.5) * 0.5;
        return [...prev, next].slice(-50);
      });
      setTemperatureData(prev => {
        const last = prev[prev.length - 1] ?? baseT;
        const next = last * 0.9 + baseT * 0.1 + (Math.random() - 0.5) * 0.8;
        return [...prev, next].slice(-50);
      });
      setCurrentData(prev => {
        const last = prev[prev.length - 1] ?? baseC;
        const next = last * 0.85 + baseC * 0.15 + (Math.random() - 0.5) * 1.5;
        return [...prev, next].slice(-50);
      });
    }, 200);
    return () => clearInterval(interval);
  }, [currentDevice?.id, currentDevice]);

  // 健康评分维度 - 优先用真实数据，回退到默认
  const healthDims: HealthDims = currentDevice?.healthDimensions ?? {
    spindle: 70, servo: 70, hydraulics: 70, lubrication: 70, electrical: 70,
  };
  const radarValues = (Object.keys(healthDims) as HealthDimKey[]).map(k => healthDims[k]);
  const worst = pickWorstDim(healthDims);

  // 触发 GenAI 报告生成
  const handleGenerateReport = useCallback(() => {
    if (!currentDevice) return;
    setReportSource(buildHealthReport(currentDevice, worst.key));
  }, [currentDevice, worst.key]);

  // 健康分 (提供给 Radar / Header 共用)
  const healthScore = currentDevice?.healthScore ?? 85;
  // 触发生成报告时再计算状态,避免不必要的渲染
  void getHealthStatus(healthScore);

  return (
    <div className="space-y-6">
      <DeviceHeader
        device={currentDevice}
        deviceIdFallback={id ?? 'device'}
        onBack={() => navigate(-1)}
        onOpen3D={() => setShow3DTwin(true)}
        onViewWorkOrders={() => navigate(`/work-orders?device=${id}`)}
        highlight3D={activeTab === '3d'}
      />

      {/* 3D Twin Modal / Overlay */}
      {show3DTwin && currentDevice && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-slate-900 w-full h-full rounded-2xl overflow-hidden relative flex flex-col">
            {/* 3D Header */}
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-10 bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-3 text-white">
                  <span className="text-cyan-400">◆</span> 数字孪生: {id}
                </h2>
                <p className="text-slate-400 text-sm">{currentDevice.name} · {currentDevice.model}</p>
              </div>
              <Button
                type="text"
                icon={<X className="text-white" size={20} />}
                onClick={() => { setShow3DTwin(false); setSelectedPart(null); }}
                className="hover:bg-white/10 pointer-events-auto"
              />
            </div>

            <div className="flex-1 pt-16">
              <Suspense fallback={<div className="h-[400px] flex items-center justify-center text-slate-400">3D 模型加载中...</div>}>
                <DeviceTwin
                  device={currentDevice}
                  selectedPart={selectedPart}
                  onSelectPart={setSelectedPart}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        type="card"
        items={[
          {
            key: 'health',
            label: <span className="flex items-center gap-2"><Activity size={16} /> 健康 360</span>,
            children: (
              <Health360Tab
                device={currentDevice}
                healthDims={healthDims}
                radarValues={radarValues}
                trendOption={TREND_OPTION}
                reportSource={reportSource}
                onGenerateReport={handleGenerateReport}
                onAnchorToMonitoring={() => setActiveTab('monitoring')}
              />
            ),
          },
          {
            key: 'tuning',
            label: <span className="flex items-center gap-2"><Sliders size={16} /> AI 自调优</span>,
            children: currentDevice ? (
              <SelfTuningPanel device={currentDevice} />
            ) : (
              <div className="text-slate-400 text-center py-12">请先选择设备</div>
            ),
          },
          {
            key: 'monitoring',
            label: <span className="flex items-center gap-2"><Gauge size={16} /> 实时监控</span>,
            children: (
              <MonitoringTab
                device={currentDevice}
                vibrationData={vibrationData}
                temperatureData={temperatureData}
                currentData={currentData}
              />
            ),
          },
          {
            key: 'bom',
            label: <span className="flex items-center gap-2">物料清单 (BOM)</span>,
            children: <BomTab />,
          },
        ]}
      />
    </div>
  );
};

export default DeviceDetail;
