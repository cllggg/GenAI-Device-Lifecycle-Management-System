/**
 * 实时仿真引擎 (P11-1)
 * 定时注入告警/状态变化, 让演示更"鲜活"
 * - 可在 Settings 关闭
 * - 节流: 用户在未浏览时减速
 * - 通过事件总线广播, 任何组件可订阅
 */
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/selectors';
import type { AlertLevel, Device, AlertItem } from '../types';
import { emit, on } from '../copilot/events';

// ---- 预置的告警模板 (贴近工业场景) ----
const ALERT_TEMPLATES: { level: AlertLevel; msg: string; weight: number }[] = [
  { level: 'warning', msg: '主轴温度持续上升, 建议关注冷却系统', weight: 3 },
  { level: 'warning', msg: 'X 轴伺服电机电流偏高, 检查润滑', weight: 2 },
  { level: 'critical', msg: '振动传感器峰值超阈值, 疑似主轴不平衡', weight: 1 },
  { level: 'warning', msg: '液压系统压力波动, 排查密封件', weight: 2 },
  { level: 'info', msg: '刀具寿命预测: 还可加工约 120 件', weight: 4 },
  { level: 'info', msg: '质检 SPC 图触发预警, CPK 下降至 1.21', weight: 3 },
  { level: 'critical', msg: '急停回路被触发, 已自动停机', weight: 0.5 },
  { level: 'warning', msg: '空压机排气温度异常, 接近上限', weight: 2 },
  { level: 'info', msg: '轴承累计运行时间达 8000h, 建议下次检修更换', weight: 2 },
  { level: 'warning', msg: 'PLC 与上位机通信丢包率 1.2%', weight: 1.5 },
];

// 加权随机选择
function pickTemplate(): { level: AlertLevel; msg: string } {
  const total = ALERT_TEMPLATES.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  for (const t of ALERT_TEMPLATES) {
    r -= t.weight;
    if (r <= 0) return t;
  }
  return ALERT_TEMPLATES[0];
}

// 健康分漂移: 设备状态在 ±2 范围内随机抖动, 偶尔掉一档
function driftHealth(devices: Device[]): Device[] {
  return devices.map((d) => {
    if (d.status === 'stopped') return d;
    const delta = (Math.random() - 0.5) * 4; // ±2
    let next = Math.round(d.healthScore + delta);
    // 0.5% 概率掉一档
    if (Math.random() < 0.005) next -= 8;
    next = Math.max(20, Math.min(100, next));
    let status = d.status;
    if (next < 60) status = 'warning';
    else if (next >= 60 && next < 85 && d.status === 'running') status = 'running';
    else if (next >= 85) status = 'running';
    return { ...d, healthScore: next, status };
  });
}

/** 仿真主循环 */
export function useSimulation() {
  const { state, pushAlert, setDevices } = useStore();
  const tickRef = useRef(0);
  // Date.now() 在 render 期是 impure, 用 useState lazy init 替代
  const [lastActivity] = useState<number>(() => Date.now());
  const lastActivityRef = useRef<number>(lastActivity);

  // 检测用户活动: 鼠标/键盘/触摸 → 重置 lastActivity
  useEffect(() => {
    const reset = () => { lastActivityRef.current = Date.now(); };
    window.addEventListener('mousemove', reset, { passive: true });
    window.addEventListener('keydown', reset);
    window.addEventListener('touchstart', reset, { passive: true });
    return () => {
      window.removeEventListener('mousemove', reset);
      window.removeEventListener('keydown', reset);
      window.removeEventListener('touchstart', reset);
    };
  }, []);

  // 主循环: 10s 一次
  useEffect(() => {
    if (!state.settings.simulationEnabled) return;
    const timer = setInterval(() => {
      tickRef.current++;
      const idleMs = Date.now() - lastActivityRef.current;
      // 空闲 5min+ → 仿真减速 (节流)
      const throttle = idleMs > 5 * 60_000 ? 3 : 1;
      // 健康分漂移: 每 2 tick (20s) 一次
      if (tickRef.current % (2 * throttle) === 0) {
        const next = driftHealth(state.devices);
        setDevices(next);
      }
      // 注入告警: 每 3 tick (30s) 一次, 70% 概率
      if (tickRef.current % (3 * throttle) === 0 && Math.random() < 0.7) {
        const device = state.devices[Math.floor(Math.random() * state.devices.length)];
        if (!device) return;
        const { level, msg } = pickTemplate();
        const alert: AlertItem = {
          key: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toISOString(),
          device: device.id,
          message: msg,
          level,
        };
        pushAlert(alert);
        emit('simulation:alert', alert);
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [state.settings.simulationEnabled, state.devices, pushAlert, setDevices]);

  return null;
}

/** 手动注入一条告警 (供测试/演示按钮调用) */
export function injectDemoAlert(pushAlert: (a: AlertItem) => void, deviceId = 'CNC-A01', level: AlertLevel = 'critical') {
  const t = ALERT_TEMPLATES.find((x) => x.level === level) ?? ALERT_TEMPLATES[0];
  const alert: AlertItem = {
    key: `manual-${Date.now()}`,
    time: new Date().toISOString(),
    device: deviceId,
    message: t.msg,
    level,
  };
  pushAlert(alert);
  emit('simulation:alert', alert);
}

/** 订阅仿真事件 (AlertCenter 等组件用) */
export { on };
