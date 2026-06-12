import React from 'react';
import RealTimeChart from '../../components/RealTimeChart';
import type { Device } from '../../types';

interface MonitoringTabProps {
  device: Device | undefined;
  vibrationData: number[];
  temperatureData: number[];
  currentData: number[];
}

/**
 * 实时监控 Tab - 4 个关键传感器实时曲线
 *  - 主轴振动 (X轴)
 *  - 主轴温度
 *  - 电机电流负载
 *  - 进给速度 (基于振动换算)
 */
export const MonitoringTab: React.FC<MonitoringTabProps> = ({
  device, vibrationData, temperatureData, currentData,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
    <RealTimeChart
      title="主轴振动 (X轴)"
      data={vibrationData}
      color="#EF4444"
      unit="mm/s"
      thresholds={[
        { value: device?.thresholds?.vibrationMax ?? 4.5, label: 'ISO 振动阈值', color: '#EF4444' },
        { value: 3.0, label: '警戒值', color: '#F59E0B' },
      ]}
    />
    <RealTimeChart
      title="主轴温度"
      data={temperatureData}
      color="#F59E0B"
      unit="°C"
      thresholds={[
        { value: device?.thresholds?.temperatureMax ?? 85, label: '温度上限', color: '#EF4444' },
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
);
