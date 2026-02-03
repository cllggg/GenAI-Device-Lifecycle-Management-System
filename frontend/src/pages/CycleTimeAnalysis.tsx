import React, { useState } from 'react';
import { Card, Button, Statistic, Alert, Drawer, Timeline, Tag } from 'antd';
import { TrendingUp, TrendingDown, AlertTriangle, Sparkles, History, ChevronRight, Activity } from 'lucide-react';
import ReactECharts from 'echarts-for-react';

const CycleTimeAnalysis: React.FC = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiReport, setAiReport] = useState('');

  const option = {
    title: { text: '' },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', data: ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'] },
    yAxis: { type: 'value', name: '秒 (s)' },
    series: [
      { 
        name: '实际节拍', 
        type: 'bar', 
        data: [52, 53, 65, 51, 52, 54, 50], 
        itemStyle: { 
          color: (params: any) => params.value > 60 ? '#F59E0B' : '#2563EB' 
        } 
      },
      { name: '目标值', type: 'line', data: [50, 50, 50, 50, 50, 50, 50], itemStyle: { color: '#10B981' }, lineStyle: { type: 'dashed' } }
    ]
  };

  const handleShowAiReport = () => {
    setIsDrawerOpen(true);
    setIsGenerating(true);
    setAiReport('');
    
    const report = `基于对 10:00 时段节拍异常 (65s) 的深度分析：

**1. 根本原因归因：**
- **进给倍率调整**：检测到操作员在 10:05 将进给倍率从 100% 调低至 80%。
- **刀具负载异常**：主轴负载在异常时段上升了 12%，推测刀具已进入磨损剧烈期。

**2. 建议措施：**
- 检查 T03 号刀具的磨损状态。
- 询问操作员调低进给倍率的具体原因（是否发现振动增加）。

**3. 预计收益：**
- 恢复标准节拍后，单班产出可增加约 12 件。`;

    let i = 0;
    const interval = setInterval(() => {
      setAiReport(report.substring(0, i));
      i++;
      if (i > report.length) {
        clearInterval(interval);
        setIsGenerating(false);
      }
    }, 20);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">生产节拍智能分析</h1>
          <p className="text-slate-500">自动识别产线瓶颈并进行 AI 根因归因</p>
        </div>
        <Button icon={<History size={16} />}>查看历史报告</Button>
      </div>

      <Alert
        title="检测到加工耗时异常"
        description="10:00 时段平均节拍时间为 65s，超过基线 30%。建议立即进行归因分析。"
        type="warning"
        showIcon
        icon={<AlertTriangle className="animate-pulse" />}
        action={
          <Button size="small" type="primary" ghost onClick={handleShowAiReport}>
            AI 归因分析
          </Button>
        }
        className="border-amber-100 bg-amber-50 shadow-sm"
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="平均节拍时间" 
            value={53.4} 
            suffix="s" 
            valueStyle={{ color: '#cf1322' }}
            prefix={<TrendingUp size={16} />} 
          />
          <div className="text-xs text-slate-500 mt-2 flex justify-between">
            <span>目标: 50s</span>
            <span className="text-red-500 font-medium">+6.8%</span>
          </div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="OEE 损失 (节拍)" 
            value={12.5} 
            suffix="%" 
            valueStyle={{ color: '#cf1322' }}
          />
          <div className="text-xs text-slate-500 mt-2">由于微小停机与降速导致</div>
        </Card>
        <Card className="hover:shadow-md transition-shadow">
          <Statistic 
            title="班次已产出" 
            value={142} 
            prefix={<TrendingDown size={16} className="text-green-500" />} 
          />
          <div className="text-xs text-slate-500 mt-2">距离目标还差 58 件</div>
        </Card>
      </div>

      <Card 
        title={<div className="flex items-center gap-2"><Activity size={18} /> 实时节拍趋势</div>}
        extra={<Tag color="processing">实时更新中</Tag>}
        className="shadow-sm"
      >
        <ReactECharts option={option} style={{ height: 350 }} />
      </Card>

      <Drawer
        title={
          <div className="flex items-center gap-2">
            <Sparkles className="text-purple-500" size={20} />
            <span>AI 生产节拍归因报告</span>
          </div>
        }
        placement="right"
        onClose={() => setIsDrawerOpen(false)}
        open={isDrawerOpen}
        size="large"
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setIsDrawerOpen(false)}>关闭</Button>
            <Button type="primary" icon={<ChevronRight size={16} />}>下发优化策略</Button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div className="text-xs font-bold text-slate-400 uppercase mb-2">异常上下文</div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500">设备编号</div>
                <div className="font-medium text-sm">CNC-001</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">异常时段</div>
                <div className="font-medium text-sm">10:00 - 10:15</div>
              </div>
            </div>
          </div>

          <div className="prose prose-sm max-w-none">
            {aiReport || (isGenerating && <div className="flex items-center gap-2 text-slate-400 italic"><Sparkles size={16} className="animate-spin" /> 正在深度分析传感器波形与操作日志...</div>)}
            <div className="whitespace-pre-wrap leading-relaxed text-slate-700">
              {aiReport}
            </div>
          </div>

          {!isGenerating && aiReport && (
            <div className="mt-8">
              <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                <History size={16} /> 关联事件溯源
              </h4>
              <Timeline
                items={[
                  {
                    color: 'red',
                    children: '10:05 进给倍率调低至 80% (手动触发)',
                  },
                  {
                    color: 'orange',
                    children: '10:02 主轴负载升至 112% (预警阈值)',
                  },
                  {
                    color: 'green',
                    children: '08:00 本班次加工开始',
                  },
                ]}
              />
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
};

export default CycleTimeAnalysis;
