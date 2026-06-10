import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Activity, 
  Gauge, 
  FileText, 
  Box, 
  Bot,
  Download,
  X,
  Plus
} from 'lucide-react';
import { Tabs, Button, Tag, Progress, Card, Table } from 'antd';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import RealTimeChart from '../components/RealTimeChart';
import { useStreamingText } from '../hooks/useStreamingText';
import { useDevices } from '../store';
import DeviceTwin from '../components/three/DeviceTwin';
import type { DeviceStatus } from '../types';

const STATUS_TAG: Record<DeviceStatus, { color: string; text: string }> = {
  running: { color: 'success', text: '运行中' },
  warning: { color: 'warning', text: '预警' },
  stopped: { color: 'error', text: '停机' },
  maintenance: { color: 'processing', text: '维修中' },
};

const DeviceDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const devices = useDevices();
  const currentDevice = devices.find(d => d.id === id);
  const [activeTab, setActiveTab] = useState('health');
  const [reportSource, setReportSource] = useState('');
  const streaming = useStreamingText(reportSource, { speed: 15 });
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
  }, [currentDevice?.id]);

  // 健康评分维度 - 优先用真实数据，回退到默认
  const healthDims = currentDevice?.healthDimensions ?? {
    spindle: 70, servo: 70, hydraulics: 70, lubrication: 70, electrical: 70,
  };
  const DIM_LABELS: Record<keyof typeof healthDims, string> = {
    spindle: '主轴',
    servo: '伺服',
    hydraulics: '液压',
    lubrication: '润滑',
    electrical: '电气',
  };
  const radarValues = (Object.keys(healthDims) as Array<keyof typeof healthDims>).map(k => healthDims[k]);
  // 健康分最低维度 (用于 AI 报告根因)
  const worstKey = (Object.entries(healthDims) as Array<[keyof typeof healthDims, number]>)
    .sort((a, b) => a[1] - b[1])[0];
  const worstLabel = DIM_LABELS[worstKey[0]];
  const worstScore = worstKey[1];

  // Health Radar Chart Option
  const radarOption = {
    title: { text: '' },
    tooltip: {},
    radar: {
      indicator: (Object.keys(healthDims) as Array<keyof typeof healthDims>).map(k => ({
        name: DIM_LABELS[k], max: 100,
      })),
      radius: '65%',
      splitNumber: 4,
      axisName: {
        color: '#64748b',
        formatter: (name: string, indicator: any) => {
          const score = healthDims[indicator.name as keyof typeof healthDims] ?? 70;
          return `{a|${name}}\n{b|${score}}`;
        },
        rich: {
          a: { fontSize: 12, color: '#64748b', align: 'center' },
          b: { fontSize: 14, fontWeight: 'bold', color: '#1e293b', align: 'center', padding: [4, 0] }
        }
      }
    },
    series: [
      {
        name: '健康指标',
        type: 'radar',
        data: [
          {
            value: radarValues,
            name: '当前状态',
            itemStyle: { color: '#2563EB' },
            areaStyle: {
              color: new echarts.graphic.RadialGradient(0.5, 0.5, 1, [
                { offset: 0, color: 'rgba(37, 99, 235, 0.1)' },
                { offset: 1, color: 'rgba(37, 99, 235, 0.4)' }
              ])
            },
            symbolSize: 6,
          }
        ]
      }
    ]
  };

  // Health Trend Chart Option
  const trendOption = {
    tooltip: { 
      trigger: 'axis',
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderWidth: 0,
      shadowBlur: 10,
      shadowColor: 'rgba(0,0,0,0.1)'
    },
    legend: {
      data: ['实测评分', 'AI 预测', '置信区间'],
      bottom: 0
    },
    grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: ['周一', '周二', '周三', '周四', '周五', '周六', '周日', '预测1', '预测2', '预测3'],
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisLabel: { color: '#64748b' }
    },
    yAxis: { 
      type: 'value', 
      max: 100, 
      min: 0,
      splitLine: { lineStyle: { type: 'dashed', color: '#f1f5f9' } }
    },
    series: [
      {
        name: '实测评分',
        type: 'line',
        data: [95, 94, 93, 92, 88, 87, 85],
        smooth: true,
        lineStyle: { color: '#2563EB', width: 3 },
        symbolSize: 8,
        itemStyle: { color: '#2563EB' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(37, 99, 235, 0.2)' },
            { offset: 1, color: 'rgba(37, 99, 235, 0.0)' }
          ])
        }
      },
      {
        name: 'AI 预测',
        type: 'line',
        data: [null, null, null, null, null, null, 85, 83, 80, 78],
        smooth: true,
        lineStyle: { color: '#F59E0B', width: 3, type: 'dashed' },
        symbol: 'diamond',
        symbolSize: 8,
        itemStyle: { color: '#F59E0B' }
      },
      {
        name: '置信区间',
        type: 'line',
        data: [null, null, null, null, null, null, [85, 85], [80, 86], [75, 85], [72, 84]],
        smooth: true,
        lineStyle: { opacity: 0 },
        stack: 'confidence',
        areaStyle: { color: 'rgba(245, 158, 11, 0.1)' },
        symbol: 'none'
      }
    ]
  };

  const handleGenerateReport = () => {
    if (!currentDevice) return;
    const rt = currentDevice.realtime;
    const t = rt?.temperature ?? 0;
    const v = rt?.vibration ?? 0;
    const l = rt?.load ?? 0;

    // 根据最差维度生成不同的报告模板
    const dimToAdvice: Record<string, { root: string; action: string; tool: string }> = {
      spindle: {
        root: '主轴单元振动 ${v}mm/s 与温度 ${t}°C 已超过阈值 ${currentDevice.thresholds?.vibrationMax ?? 4.5}mm/s，谐波特征与轴承早期磨损一致。',
        action: '立即停机检查主轴轴承 (SKF 6004) 的游隙与润滑膜厚度；建议在 24h 内完成振动复测。',
        tool: '推荐先更换 T03 刀具并恢复标准进给倍率 100%，以排除刀具不平衡因素。',
      },
      servo: {
        root: '伺服系统跟随误差偏大、关节扭矩告警，结合关节编码器数据存在爬行特征，疑似谐波减速器内润滑不足。',
        action: '检查 A1/A3 关节减速器油色与含水量，更换 Klüber Isoflex NBU-15 润滑脂。',
        tool: '停机后 4 小时内执行机械回零与精度补偿，避免带载位置误差扩大。',
      },
      hydraulics: {
        root: '液压系统油温 ${t}°C 已临近告警值 80°C，滤油器压差持续升高，阀块响应时间延长。',
        action: '停机更换液压油滤芯 (HC9600FKT8H)，同步清洗油箱磁棒。',
        tool: '建议加装油温在线监测，长期均值超 65°C 需排查冷却器。',
      },
      lubrication: {
        root: '润滑点 6/8 的 LDI 指数低于警戒线 0.8，自动注油器周期异常。',
        action: '立即派工到现场补注 Shell Gadus S2 V220 润滑脂，复位注油器计数。',
        tool: '同时检查 1 号润滑分配阀 (1/16) 是否有堵塞。',
      },
      electrical: {
        root: '主回路电流谐波 THD 偏高 4.2%，功率因数 0.85 低于基准 0.92，变频器 IGBT 温度 ${t}°C 已逼近阈值。',
        action: '检查变频器直流母线电容 ESR，更换老化的散热风扇。',
        tool: '确认最近一次电网谐波评估是否在 3 个月内，必要时加装有源滤波器。',
      },
    };
    const advice = dimToAdvice[worstKey[0]] ?? dimToAdvice.spindle;
    const root = advice.root.replace('${v}', v.toFixed(1)).replace('${t}', `${t}`).replace('${l}', l.toFixed(0));

    setReportSource(`# ${currentDevice.id} ${currentDevice.name} - AI 健康诊断报告

> **生成时间**: ${new Date().toLocaleString('zh-CN')}  
> **当前健康分**: ${currentDevice.healthScore}  |  **最差维度**: ${worstLabel} (${worstScore} 分)  
> **AI 建议等级**: ${currentDevice.healthScore >= 80 ? '🟢 正常巡检' : currentDevice.healthScore >= 60 ? '🟡 关注' : '🔴 立即介入'}

## 1. 关键发现
- **核心症状**: ${root}
- **关联信号**: 主轴负载 ${l}%、电流 ${rt?.current ?? '-'}A、功率 ${rt?.powerKw ?? '-'}kW
- **历史对比**: 同类设备健康分平均 86，本机 ${currentDevice.healthScore}，处于均值线下方 ${86 - currentDevice.healthScore} 分

## 2. 根因归因
${advice.action}

## 3. 建议措施
- [ ] **72h 内**: ${advice.action}
- [ ] **下次停机**: ${advice.tool}
- [ ] **预防性工单**: 建议自动创建一张 "${currentDevice.id} 设备深度保养" 工单 (普通优先级)

## 4. 关联风险
- 所在产线: ${currentDevice.line}
- 最近一次保养: ${currentDevice.lastMaintenance}
- 估算停机损失: ¥${currentDevice.hourlyCost ?? 0}/h`);
  };

  const renderReportContent = (content: string) => {
    if (!content) return null;

    // Simple regex to find the traceability links like [查看原始波形 📊]
    const parts = content.split(/(\[查看.*?波形 📊\])/g);

    return parts.map((part, index) => {
      if (part.match(/\[查看.*?波形 📊\]/)) {
        return (
          <span
            key={index}
            className="text-primary hover:underline cursor-pointer inline-flex items-center gap-1 font-bold ml-1"
            onClick={() => setActiveTab('monitoring')}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  const getHealthStatus = (score: number) => {
    if (score >= 85) return { color: '#10B981', text: '健康', status: 'success' };
    if (score >= 60) return { color: '#F59E0B', text: '预警', status: 'warning' };
    return { color: '#EF4444', text: '危险', status: 'exception' };
  };

  const healthScore = currentDevice?.healthScore ?? 85;
  const healthStatus = getHealthStatus(healthScore);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button 
          icon={<ArrowLeft size={18} />} 
          type="text" 
          onClick={() => navigate(-1)} 
          className="hover:bg-slate-100"
        />
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
            {currentDevice?.name ?? `设备 ${id}`}
            {currentDevice && (
              <Tag color={STATUS_TAG[currentDevice.status].color}>
                {STATUS_TAG[currentDevice.status].text}
              </Tag>
            )}
          </h1>
          <p className="text-slate-500">
            编号: <span className="font-mono">{id}</span>
            {currentDevice?.model && <> | 型号: {currentDevice.model}</>}
            {currentDevice?.workshop && (
              <> | 位置: {currentDevice.workshop} - {currentDevice.line}</>
            )}
          </p>
        </div>
        <div className="ml-auto flex gap-3">
           <Button 
             icon={<Box size={16} />} 
             onClick={() => setShow3DTwin(true)}
             className={activeTab === '3d' ? 'bg-primary text-white' : ''}
           >
             查看 3D 孪生
           </Button>
           <Button icon={<FileText size={16} />} onClick={() => navigate(`/work-orders?device=${id}`)}>维保日志</Button>
        </div>
      </div>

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
              <DeviceTwin
                device={currentDevice}
                selectedPart={selectedPart}
                onSelectPart={setSelectedPart}
              />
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
              <div className="space-y-6">
                {/* Health Score & Radar */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Score Card */}
                  <Card className="shadow-sm">
                    <div className="text-center py-6">
                      <h3 className="text-lg font-medium text-slate-500 mb-4">综合健康评分</h3>
                      <div className="relative inline-flex items-center justify-center">
                         <Progress 
                           type="circle" 
                           percent={healthScore} 
                           size={180} 
                           strokeColor={healthStatus.color} 
                           strokeWidth={12}
                           format={(percent) => (
                             <div className="flex flex-col items-center">
                               <span className="text-4xl font-bold text-slate-800">{percent}</span>
                               <span className="text-sm font-medium mt-1" style={{ color: healthStatus.color }}>
                                 {healthStatus.text}
                               </span>
                             </div>
                           )}
                         />
                      </div>
                      <div className="mt-6 flex justify-center gap-4">
                        <div className="text-center px-4 border-r border-border">
                           <div className="text-xs text-slate-400">预测评分 (3天后)</div>
                           <div className="font-bold text-warning">78</div>
                        </div>
                        <div className="text-center px-4">
                           <div className="text-xs text-slate-400">健康度变化 (7天)</div>
                           <div className="font-bold text-danger">-5%</div>
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Deterioration Radar */}
                  <Card title="系统劣化分析" className="shadow-sm">
                    <ReactECharts option={radarOption} style={{ height: '300px' }} />
                  </Card>

                  {/* GenAI Report */}
                  <Card 
                    title={<span className="flex items-center gap-2 text-primary"><Bot size={18} /> GenAI 健康报告</span>} 
                    className="shadow-sm flex flex-col"
                    extra={
                      <div className="flex gap-2">
                        <Button size="small" icon={<Download size={14} />} onClick={() => {
                          if (!streaming.text) return;
                          const blob = new Blob([streaming.text], { type: 'text/markdown;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const link = document.createElement('a');
                          link.href = url;
                          link.download = `health-report-${currentDevice?.id ?? 'device'}.md`;
                          link.click();
                          URL.revokeObjectURL(url);
                        }}>导出 PDF</Button>
                        <Button size="small" onClick={handleGenerateReport} loading={streaming.isStreaming} type="primary">重新生成</Button>
                      </div>
                    }
                  >
                    <div className="bg-slate-50 rounded-lg p-4 min-h-[250px] text-sm leading-relaxed text-slate-700 whitespace-pre-wrap font-medium">
                      {streaming.text ? (
                        <div>{renderReportContent(streaming.text)}</div>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
                          <Bot size={32} className="opacity-20" />
                          <p>点击“重新生成”分析传感器数据...</p>
                        </div>
                      )}
                    </div>
                  </Card>
                </div>

                {/* Trend Prediction */}
                <Card title="健康趋势预测 (7天历史 + 3天预测)" className="shadow-sm">
                   <ReactECharts option={trendOption} style={{ height: '300px' }} />
                </Card>
              </div>
            )
          },
          {
            key: 'monitoring',
            label: <span className="flex items-center gap-2"><Gauge size={16} /> 实时监控</span>,
            children: (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <RealTimeChart
                   title="主轴振动 (X轴)"
                   data={vibrationData}
                   color="#EF4444"
                   unit="mm/s"
                   thresholds={[
                     { value: currentDevice?.thresholds?.vibrationMax ?? 4.5, label: 'ISO 振动阈值', color: '#EF4444' },
                     { value: 3.0, label: '警戒值', color: '#F59E0B' },
                   ]}
                 />
                 <RealTimeChart
                   title="主轴温度"
                   data={temperatureData}
                   color="#F59E0B"
                   unit="°C"
                   thresholds={[
                     { value: currentDevice?.thresholds?.temperatureMax ?? 85, label: '温度上限', color: '#EF4444' },
                   ]}
                 />
                 <RealTimeChart
                   title="电机电流负载"
                   data={currentData}
                   color="#2563EB"
                   unit="A"
                   thresholds={[
                     { value: 30, label: '额定电流', color: '#F59E0B' },
                   ]}
                 />
                 <RealTimeChart
                   title="进给速度"
                   data={vibrationData.map(v => v * 100)}
                   color="#10B981"
                   unit="mm/min"
                 />
              </div>
            )
          },
          {
            key: 'bom',
            label: <span className="flex items-center gap-2"><Box size={16} /> 物料清单 (BOM)</span>,
            children: (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-slate-800">关键部件清单</h3>
                  <Button type="primary" ghost icon={<Plus size={16} />}>添加部件</Button>
                </div>
                <Table 
                  pagination={false}
                  dataSource={[
                    { key: '1', part: '主轴轴承', model: 'SKF-6004', spec: '20x42x12mm', stock: 5, status: 'normal' },
                    { key: '2', part: '伺服电机', model: 'Fanuc A06B', spec: '2.5kW / 3000rpm', stock: 1, status: 'warning' },
                    { key: '3', part: '导轨滑块', model: 'THK HSR25', spec: '标准精度 / 预紧', stock: 8, status: 'normal' },
                    { key: '4', part: '冷却液泵', model: 'Grundfos MTR', spec: '3-stage / 25L/min', stock: 0, status: 'critical' },
                  ]}
                  columns={[
                    { title: '部件名称', dataIndex: 'part', key: 'part', render: text => <span className="font-medium">{text}</span> },
                    { title: '型号规格', dataIndex: 'model', key: 'model', render: (text, record: any) => (
                      <div>
                        <div>{text}</div>
                        <div className="text-xs text-slate-400">{record.spec}</div>
                      </div>
                    )},
                    { title: '实时库存', dataIndex: 'stock', key: 'stock', render: (stock, record: any) => (
                      <Tag color={record.status === 'critical' ? 'red' : record.status === 'warning' ? 'orange' : 'green'}>
                        {stock} 件
                      </Tag>
                    )},
                    { title: '操作', key: 'action', render: () => <Button type="link">详情</Button> }
                  ]}
                  className="bg-white rounded-lg border border-slate-200 overflow-hidden"
                />
              </div>
            )
          }
        ]}
      />
    </div>
  );
};

export default DeviceDetail;
