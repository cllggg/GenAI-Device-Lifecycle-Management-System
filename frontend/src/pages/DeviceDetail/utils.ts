import type { Device } from '../../types';
import type { DeviceStatus } from '../../types';

export const STATUS_TAG: Record<DeviceStatus, { color: string; text: string }> = {
  running: { color: 'success', text: '运行中' },
  warning: { color: 'warning', text: '预警' },
  stopped: { color: 'error', text: '停机' },
  maintenance: { color: 'processing', text: '维修中' },
};

/**
 * 根据健康评分返回色值/文字/状态
 *  - >= 85 健康
 *  - >= 60 预警
 *  - < 60  危险
 */
export function getHealthStatus(score: number): { color: string; text: string; status: 'success' | 'warning' | 'exception' } {
  if (score >= 85) return { color: '#10B981', text: '健康', status: 'success' };
  if (score >= 60) return { color: '#F59E0B', text: '预警', status: 'warning' };
  return { color: '#EF4444', text: '危险', status: 'exception' };
}

/** 健康维度 key -> 中文标签 */
export const HEALTH_DIM_LABELS: Record<'spindle' | 'servo' | 'hydraulics' | 'lubrication' | 'electrical', string> = {
  spindle: '主轴', servo: '伺服', hydraulics: '液压', lubrication: '润滑', electrical: '电气',
};

export interface BomRow {
  key: string;
  part: string;
  model: string;
  spec: string;
  stock: number;
  status: 'normal' | 'warning' | 'critical';
}

/** Mock BOM 数据 - 实际应来自 store */
export const MOCK_BOM: BomRow[] = [
  { key: '1', part: '主轴轴承',  model: 'SKF-6004',     spec: '20x42x12mm',         stock: 5, status: 'normal' },
  { key: '2', part: '伺服电机',  model: 'Fanuc A06B',   spec: '2.5kW / 3000rpm',    stock: 1, status: 'warning' },
  { key: '3', part: '导轨滑块',  model: 'THK HSR25',    spec: '标准精度 / 预紧',     stock: 8, status: 'normal' },
  { key: '4', part: '冷却液泵',  model: 'Grundfos MTR', spec: '3-stage / 25L/min',  stock: 0, status: 'critical' },
];

/** 安全取设备 id (避免 undefined) */
export const deviceId = (d: Device | undefined, fallback = 'device') => d?.id ?? fallback;
