/**
 * 仿真引擎 - 本地 fallback
 * 当 WsClient 断线 / 后端无 WS 推送时, 用 setInterval 模拟设备状态变更
 * 用途: Demo / 断网 / 后端未就绪
 */
import type { WsEvent, WsEventType } from '../service/wsClient';
import type { Device, AlertItem, AlertLevel } from '../types';
import { getWsClient } from '../service/wsClient';

export interface SimEngineConfig {
  /** tick 间隔 ms */
  tickMs?: number;
  /** 是否自动启动 */
  autoStart?: boolean;
  /** 设备集合 (用于随机扰动) */
  devices: () => Device[];
  /** 推 alert 时是否入库 */
  pushAlert?: (alert: AlertItem) => void;
}

export class SimulationEngine {
  private timer: number | null = null;
  private config: Required<SimEngineConfig>;
  private ws = getWsClient();
  private statusUnsub: (() => void) | null = null;

  constructor(config: SimEngineConfig) {
    this.config = {
      tickMs: 3000,
      autoStart: false,
      pushAlert: () => {},
      ...config,
    };
    if (this.config.autoStart) this.start();
  }

  start() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tick(), this.config.tickMs);
    // 监听 WS 状态: 断线时降级为本地仿真
    this.statusUnsub = this.ws.onStatus((s) => {
      if (s === 'disconnected') {
        this.startLocalFallback();
      } else if (s === 'connected') {
        this.stopLocalFallback();
      }
    });
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.statusUnsub?.();
    this.statusUnsub = null;
  }

  private startLocalFallback() {
    if (this.timer !== null) return;
    // 断网时把 tick 缩短, 让前端有"假活"感觉
    this.timer = window.setInterval(() => this.tick(true), 1000);
  }

  private stopLocalFallback() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(isFallback = false) {
    const devices = this.config.devices();
    if (devices.length === 0) return;
    const device = devices[Math.floor(Math.random() * devices.length)];
    const isAlert = Math.random() < 0.05;  // 5% 概率推告警

    if (isAlert) {
      const level: AlertLevel = (['info', 'warning', 'critical'] as AlertLevel[])[Math.floor(Math.random() * 3)];
      const alert: AlertItem = {
        key: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        device: device.id,
        level,
        message: isFallback
          ? `[模拟] ${device.name} 检测到 ${level} 级别异常 (断网 fallback)`
          : `[仿真] ${device.name} 出现 ${level} 级别事件`,
        time: new Date().toISOString(),
      };
      this.config.pushAlert(alert);
      this.emit('alert.created', alert);
    } else {
      // 微调健康分
      const delta = Math.floor((Math.random() - 0.5) * 4);  // -2 ~ +2
      this.emit('device.updated', {
        id: device.id,
        healthDelta: delta,
        isFallback,
      });
    }
  }

  private emit<T>(type: WsEventType, payload: T) {
    const evt: WsEvent<T> = { type, payload, ts: Date.now() };
    // 通过 wsClient 的 emit (内部 publish 给所有 on() 订阅者)
    // 由于 WsClient 没有 public emit, 我们 hack: 直接调用 listeners
    // 这里用 dispatchEvent 走 EventTarget 自定义事件路径
    window.dispatchEvent(new CustomEvent(`ws:${type}`, { detail: evt }));
  }
}

/** 业务模块订阅 WS 事件的统一 hook */
export function subscribeWsEvent<T = unknown>(
  type: WsEventType,
  handler: (payload: T) => void,
): () => void {
  const listener = (e: Event) => {
    const ce = e as CustomEvent<WsEvent<T>>;
    handler(ce.detail.payload);
  };
  window.addEventListener(`ws:${type}`, listener);
  return () => window.removeEventListener(`ws:${type}`, listener);
}
