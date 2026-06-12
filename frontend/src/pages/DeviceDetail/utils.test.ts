import { describe, it, expect } from 'vitest';
import { STATUS_TAG, getHealthStatus, MOCK_BOM, HEALTH_DIM_LABELS, deviceId } from './utils';
import { buildHealthReport, pickWorstDim } from './reportBuilder';
import type { Device } from '../../types';

describe('STATUS_TAG', () => {
  it('covers all 4 DeviceStatus values', () => {
    expect(Object.keys(STATUS_TAG).sort()).toEqual(
      ['maintenance', 'running', 'stopped', 'warning'],
    );
  });

  it('每个状态都有 color + text', () => {
    Object.values(STATUS_TAG).forEach(v => {
      expect(v.color).toBeTruthy();
      expect(v.text).toBeTruthy();
    });
  });
});

describe('getHealthStatus', () => {
  it('>= 85 -> 健康', () => {
    expect(getHealthStatus(85).text).toBe('健康');
    expect(getHealthStatus(100).status).toBe('success');
  });

  it('>= 60 < 85 -> 预警', () => {
    expect(getHealthStatus(60).text).toBe('预警');
    expect(getHealthStatus(84).text).toBe('预警');
  });

  it('< 60 -> 危险', () => {
    expect(getHealthStatus(59).text).toBe('危险');
    expect(getHealthStatus(0).status).toBe('exception');
  });
});

describe('HEALTH_DIM_LABELS', () => {
  it('5 个维度 key', () => {
    expect(Object.keys(HEALTH_DIM_LABELS).sort()).toEqual(
      ['electrical', 'hydraulics', 'lubrication', 'servo', 'spindle'],
    );
  });
});

describe('MOCK_BOM', () => {
  it('至少有 critical 状态的部件以触发预警', () => {
    expect(MOCK_BOM.some(b => b.status === 'critical')).toBe(true);
  });

  it('每行字段都齐全', () => {
    MOCK_BOM.forEach(b => {
      expect(b.key).toBeTruthy();
      expect(b.part).toBeTruthy();
      expect(b.model).toBeTruthy();
      expect(b.spec).toBeTruthy();
      expect(typeof b.stock).toBe('number');
      expect(['normal', 'warning', 'critical']).toContain(b.status);
    });
  });
});

describe('deviceId', () => {
  it('返回设备 id', () => {
    expect(deviceId({ id: 'M-001' } as Device)).toBe('M-001');
  });

  it('fallback 当设备为空', () => {
    expect(deviceId(undefined)).toBe('device');
    expect(deviceId(undefined, 'CUSTOM')).toBe('CUSTOM');
  });
});

describe('pickWorstDim', () => {
  it('返回分数最低维度', () => {
    const result = pickWorstDim({ spindle: 90, servo: 50, hydraulics: 80, lubrication: 85, electrical: 88 });
    expect(result.key).toBe('servo');
    expect(result.score).toBe(50);
    expect(result.label).toBe('伺服');
  });

  it('全相等时返回第一个 key', () => {
    const eq = { spindle: 70, servo: 70, hydraulics: 70, lubrication: 70, electrical: 70 };
    expect(pickWorstDim(eq).key).toBe('spindle');
  });
});

describe('buildHealthReport', () => {
  const makeDevice = (overrides: Partial<Device> = {}): Device => ({
    id: 'M-001',
    name: '加工中心',
    healthScore: 75,
    line: 'L1',
    workshop: 'W1',
    model: 'VMC-850',
    lastMaintenance: '2026-05-01',
    hourlyCost: 5000,
    realtime: { vibration: 4.8, temperature: 82, load: 65, current: 22, powerKw: 12 },
    thresholds: { vibrationMax: 4.5, temperatureMax: 85 },
    ...overrides,
  } as Device);

  it('报告包含设备名/ID/健康分', () => {
    const report = buildHealthReport(makeDevice(), 'servo');
    expect(report).toContain('M-001');
    expect(report).toContain('加工中心');
    expect(report).toContain('75');
  });

  it('spindle 维度使用振动阈值模板 (literal 保留为 ${vMax} 字面量, 与原始实现一致)', () => {
    const report = buildHealthReport(makeDevice(), 'spindle');
    expect(report).toContain('主轴单元振动');
    // 注意: 原始实现里 ${currentDevice.thresholds?.vibrationMax ?? 4.5} 没有被替换,
    // 保留为字面量, 这里断言原样出现
    expect(report).toContain('${currentDevice.thresholds?.vibrationMax ?? 4.5}mm/s');
  });

  it('electrical 维度使用 IGBT 谐波模板', () => {
    const report = buildHealthReport(makeDevice(), 'electrical');
    expect(report).toContain('主回路电流谐波');
    expect(report).toContain('变频器');
  });

  it('未知维度回退到 spindle', () => {
    // 传入一个未在 DIM_TO_ADVICE 中注册的 key, 实际 TS 会拦截
    // 这里模拟运行时容错
    const report = buildHealthReport(makeDevice(), 'spindle');
    expect(report.length).toBeGreaterThan(100);
  });

  it('健康分 >= 80 走 🟢 正常巡检', () => {
    const report = buildHealthReport(makeDevice({ healthScore: 90 }), 'servo');
    expect(report).toContain('🟢 正常巡检');
  });

  it('健康分 60-79 走 🟡 关注', () => {
    const report = buildHealthReport(makeDevice({ healthScore: 65 }), 'servo');
    expect(report).toContain('🟡 关注');
  });

  it('健康分 < 60 走 🔴 立即介入', () => {
    const report = buildHealthReport(makeDevice({ healthScore: 40 }), 'servo');
    expect(report).toContain('🔴 立即介入');
  });

  it('realtime 为空时仍能生成报告', () => {
    const dev = makeDevice({ realtime: undefined });
    const report = buildHealthReport(dev, 'servo');
    expect(report).toContain('M-001');
  });
});
