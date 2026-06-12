import React from 'react';
import { Card, Progress, Button } from 'antd';
import { Bot, Download } from 'lucide-react';
import ReactECharts from 'echarts-for-react';
import StreamingMarkdown from '../../components/StreamingMarkdown';
import type { Device } from '../../types';
import { HEALTH_DIM_LABELS, getHealthStatus, deviceId } from './utils';
import { buildRadarOption } from './chartOptions';

type HealthDims = Record<keyof typeof HEALTH_DIM_LABELS, number>;

interface Health360TabProps {
  device: Device | undefined;
  healthDims: HealthDims;
  radarValues: number[];
  trendOption: object;
  reportSource: string;
  onGenerateReport: () => void;
  onAnchorToMonitoring: () => void;
}

/**
 * 健康 360 Tab
 *  - 综合评分 (Progress Circle)
 *  - 5 维雷达图
 *  - GenAI 报告 (流式渲染 + 导出)
 *  - 7+3 天趋势预测
 */
export const Health360Tab: React.FC<Health360TabProps> = ({
  device, healthDims, radarValues, trendOption,
  reportSource, onGenerateReport, onAnchorToMonitoring,
}) => {
  const healthScore = device?.healthScore ?? 85;
  const healthStatus = getHealthStatus(healthScore);

  return (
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
          <ReactECharts
            option={buildRadarOption(healthDims, radarValues)}
            style={{ height: '300px' }}
          />
        </Card>

        {/* GenAI Report */}
        <Card
          title={<span className="flex items-center gap-2 text-primary"><Bot size={18} /> GenAI 健康报告</span>}
          className="shadow-sm flex flex-col"
          extra={
            <div className="flex gap-2">
              <Button
                size="small"
                icon={<Download size={14} />}
                onClick={() => {
                  if (!reportSource) return;
                  const blob = new Blob([reportSource], { type: 'text/markdown;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `health-report-${deviceId(device)}.md`;
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >导出 PDF</Button>
              <Button size="small" onClick={onGenerateReport} type="primary">重新生成</Button>
            </div>
          }
        >
          <div className="bg-slate-50 rounded-lg p-4 min-h-[250px] text-sm leading-relaxed text-slate-700 font-medium">
            {reportSource ? (
              <StreamingMarkdown
                source={reportSource}
                speed={15}
                showSkip
                onAnchorClick={onAnchorToMonitoring}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
                <Bot size={32} className="opacity-20" />
                <p>点击"重新生成"分析传感器数据...</p>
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
  );
};
