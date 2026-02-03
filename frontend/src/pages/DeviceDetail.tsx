import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Activity, 
  Gauge, 
  FileText, 
  Box, 
  AlertTriangle,
  Bot,
  Download,
  X,
  Plus
} from 'lucide-react';
import { Tabs, Button, Tag, Progress, Card, Table } from 'antd';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';
import RealTimeChart from '../components/RealTimeChart';
import clsx from 'clsx';

const DeviceDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('health');
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportStream, setReportStream] = useState('');
  const [show3DTwin, setShow3DTwin] = useState(false);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);

  // Mock Real-time Data
  const [vibrationData, setVibrationData] = useState<number[]>([]);
  const [temperatureData, setTemperatureData] = useState<number[]>([]);
  const [currentData, setCurrentData] = useState<number[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setVibrationData(prev => {
        const next = [...prev, Math.random() * 2 + 10]; // 10-12 mm/s
        return next.slice(-50);
      });
      setTemperatureData(prev => {
        const next = [...prev, Math.random() * 5 + 60]; // 60-65 C
        return next.slice(-50);
      });
      setCurrentData(prev => {
        const next = [...prev, Math.random() * 10 + 20]; // 20-30 A
        return next.slice(-50);
      });
    }, 200); // 5 times per second as per design spec
    return () => clearInterval(interval);
  }, []);

  // Health Radar Chart Option
  const radarOption = {
    title: { text: '' },
    tooltip: {},
    radar: {
      indicator: [
        { name: '振动', max: 100 },
        { name: '温度', max: 100 },
        { name: '润滑', max: 100 },
        { name: '电气', max: 100 },
        { name: '机械', max: 100 },
      ],
      radius: '65%',
      splitNumber: 4,
      axisName: {
        color: '#64748b',
        formatter: (name: string, indicator: any) => {
          const score = indicator.value || 70; // Mock current values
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
            value: [65, 90, 85, 95, 88],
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
    setIsGeneratingReport(true);
    setReportStream('');
    const fullReport = `基于过去 24 小时传感器数据的分析，主轴系统的健康状况已显著下降。

**1. 关键发现：**
- **振动异常**：X 轴振动峰值在 10:00-11:00 之间多次超过 ISO 标准阈值 (4.5 mm/s)。 [查看原始波形 📊]
- **谐波失真**：电流谐波显示出与轴承磨损初期一致的异常模式。 [查看电流波形 📊]

**2. 劣化归因：**
检测到主轴负载在加工高硬度材料时出现异常波动，推测主轴轴承润滑膜厚度不足。

**3. 建议措施：**
- 立即检查 X 轴丝杠预紧力。
- 安排对主轴轴承进行润滑系统检查。
- 建议在下次停机时更换 T02 号刀具。`;

    let i = 0;
    const interval = setInterval(() => {
      setReportStream(fullReport.substring(0, i));
      i++;
      if (i > fullReport.length) {
        clearInterval(interval);
        setIsGeneratingReport(false);
      }
    }, 15);
  };

  const getHealthStatus = (score: number) => {
    if (score >= 85) return { color: '#10B981', text: '健康', status: 'success' };
    if (score >= 60) return { color: '#F59E0B', text: '预警', status: 'warning' };
    return { color: '#EF4444', text: '危险', status: 'exception' };
  };

  const healthScore = 85;
  const healthStatus = getHealthStatus(healthScore);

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
            CNC 立式加工中心 - M01
            <Tag color="success">运行中</Tag>
          </h1>
          <p className="text-slate-500">型号: Siemens 840D | 位置: A车间 - 3号线</p>
        </div>
        <div className="ml-auto flex gap-3">
           <Button 
             icon={<Box size={16} />} 
             onClick={() => setShow3DTwin(true)}
             className={activeTab === '3d' ? 'bg-primary text-white' : ''}
           >
             查看 3D 孪生
           </Button>
           <Button icon={<FileText size={16} />}>维保日志</Button>
        </div>
      </div>

      {/* 3D Twin Modal / Overlay */}
      {show3DTwin && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-8 backdrop-blur-sm">
          <div className="bg-slate-900 w-full h-full rounded-2xl overflow-hidden relative flex flex-col">
             {/* 3D Header */}
             <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-10 bg-gradient-to-b from-black/80 to-transparent">
               <div className="text-white">
                 <h2 className="text-xl font-bold flex items-center gap-3">
                   <Box className="text-cyan-400" /> 数字孪生: {id}
                 </h2>
                 <p className="text-slate-400 text-sm">实时同步 • 12ms 延迟</p>
               </div>
               <Button 
                 type="text" 
                 icon={<X className="text-white" />} 
                 onClick={() => setShow3DTwin(false)} 
                 className="hover:bg-white/10"
               />
             </div>

             {/* 3D Scene Simulation */}
             <div className="flex-1 relative bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
                {/* Simulated 3D Model */}
                <div className="relative w-96 h-96 border border-cyan-500/30 rounded-full animate-[spin_20s_linear_infinite] group cursor-pointer">
                  <div className="absolute inset-0 border border-cyan-400/20 rounded-full scale-75"></div>
                  <div className="absolute inset-0 border border-cyan-400/10 rounded-full scale-50"></div>
                  
                  {/* Interactive Part: Spindle */}
                  <div 
                    className={clsx(
                      "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-cyan-500/10 border-2 rounded-full flex items-center justify-center transition-all duration-300",
                      selectedPart === 'spindle' ? "border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.5)] bg-red-500/20" : "border-cyan-400 hover:bg-cyan-400/20 hover:scale-110"
                    )}
                    onClick={() => setSelectedPart('spindle')}
                  >
                    <span className="text-cyan-300 font-mono text-xs">主轴单元</span>
                  </div>

                  {/* Interactive Part: Motor */}
                  <div 
                     className="absolute top-10 right-20 w-16 h-16 bg-blue-500/10 border border-blue-400 rounded-lg hover:bg-blue-400/20 cursor-pointer transition-all"
                     onClick={() => setSelectedPart('motor')}
                  />
                </div>

                {/* Alarm Overlay */}
                {selectedPart === 'spindle' && (
                  <div className="absolute top-24 bg-red-500/20 border border-red-500 text-red-100 px-6 py-2 rounded animate-pulse backdrop-blur">
                    <AlertTriangle className="inline-block mr-2" size={18} />
                    严重报警：主轴振动过高
                  </div>
                )}
             </div>

             {/* Right Info Panel */}
             <div className="absolute right-0 top-20 bottom-0 w-80 bg-slate-900/90 border-l border-slate-700 p-6 transform transition-transform overflow-y-auto">
               <h3 className="text-white font-bold mb-4 border-b border-slate-700 pb-2">部件详情</h3>
               
               {selectedPart ? (
                 <div className="space-y-6 animate-in slide-in-from-right">
                   <div>
                     <label className="text-xs text-slate-500 uppercase">部件名称</label>
                     <div className="text-lg text-cyan-400 font-mono">{selectedPart === 'spindle' ? '主轴单元' : '伺服电机'}</div>
                   </div>
                   
                   <div className="space-y-3">
                     <div className="flex justify-between items-center">
                       <span className="text-slate-400 text-sm">温度</span>
                       <span className="text-white font-mono">68.5°C</span>
                     </div>
                     <Progress percent={85} showInfo={false} strokeColor="#F59E0B" trailColor="#334155" size="small" />
                     
                     <div className="flex justify-between items-center">
                       <span className="text-slate-400 text-sm">振动</span>
                       <span className={clsx("font-mono", selectedPart === 'spindle' ? "text-red-500" : "text-white")}>
                         {selectedPart === 'spindle' ? '12.4 mm/s' : '2.1 mm/s'}
                       </span>
                     </div>
                     <Progress percent={selectedPart === 'spindle' ? 95 : 30} showInfo={false} strokeColor={selectedPart === 'spindle' ? "#EF4444" : "#10B981"} trailColor="#334155" size="small" />
                   </div>

                   <div className="bg-slate-800 p-4 rounded border border-slate-700">
                     <div className="flex items-center justify-between mb-2">
                       <span className="text-slate-400 text-xs">库存状态 (ERP)</span>
                       <Tag color="orange">低库存</Tag>
                     </div>
                     <div className="text-white text-sm">SKF-6004 轴承</div>
                     <div className="text-xs text-slate-500 mt-1">剩余 2 件</div>
                   </div>

                   <Button type="primary" block icon={<FileText size={14} />}>查看手册</Button>
                 </div>
               ) : (
                 <div className="text-slate-500 text-center mt-20">
                   <Box size={48} className="mx-auto mb-4 opacity-20" />
                   <p>点击 3D 部件查看详情</p>
                 </div>
               )}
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
                        <Button size="small" icon={<Download size={14} />} onClick={() => {}}>导出 PDF</Button>
                        <Button size="small" onClick={handleGenerateReport} loading={isGeneratingReport} type="primary">重新生成</Button>
                      </div>
                    }
                  >
                    <div className="bg-slate-50 rounded-lg p-4 min-h-[250px] text-sm leading-relaxed text-slate-700 whitespace-pre-wrap font-medium">
                      {reportStream ? (
                        <div>{renderReportContent(reportStream)}</div>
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
                 <RealTimeChart title="主轴振动 (X轴)" data={vibrationData} color="#EF4444" height={250} />
                 <RealTimeChart title="主轴温度" data={temperatureData} color="#F59E0B" height={250} />
                 <RealTimeChart title="电机电流负载" data={currentData} color="#2563EB" height={250} />
                 <RealTimeChart title="进给速度" data={vibrationData.map(v => v * 100)} color="#10B981" height={250} />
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
