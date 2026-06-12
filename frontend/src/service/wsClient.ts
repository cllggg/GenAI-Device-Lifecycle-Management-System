/**
 * WebSocket 客户端 (重连 + 心跳 + 订阅)
 * 用途:
 *   - 实时告警推送 (alert.created)
 *   - 设备状态/健康分变更 (device.updated)
 *   - 工单状态变更 (workorder.updated)
 *   - Copilot 工具调用中间状态 (copilot.thinking)
 *
 * 自动重连 (指数退避), 断网时本地仿真可作 fallback
 */
import { RUNTIME_CONFIG } from '../config/env';
import { authStore } from './authStore';

export type WsEventType =
  | 'alert.created'
  | 'alert.updated'
  | 'device.updated'
  | 'workorder.updated'
  | 'copilot.thinking'
  | 'pong'
  | 'system.error';

export interface WsEvent<T = unknown> {
  type: WsEventType;
  payload: T;
  ts: number;
}

type EventHandler = (event: WsEvent) => void;

interface WsClientOptions {
  /** 重连最大延迟 (ms), 默认 30000 */
  maxBackoffMs?: number;
  /** 心跳间隔 (ms), 默认 25000 */
  heartbeatMs?: number;
  /** 连接超时 (ms), 默认 8000 */
  connectTimeoutMs?: number;
}

export class WsClient {
  private url: string;
  private ws: WebSocket | null = null;
  private listeners = new Map<WsEventType, Set<EventHandler>>();
  private reconnectAttempts = 0;
  private maxBackoffMs: number;
  private heartbeatMs: number;
  private connectTimeoutMs: number;
  private heartbeatTimer: number | null = null;
  private connectTimer: number | null = null;
  private closed = false;
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  constructor(opts: WsClientOptions = {}) {
    this.url = this.buildUrl();
    this.maxBackoffMs = opts.maxBackoffMs ?? 30000;
    this.heartbeatMs = opts.heartbeatMs ?? 25000;
    this.connectTimeoutMs = opts.connectTimeoutMs ?? 8000;
  }

  private buildUrl(): string {
    const auth = authStore.read();
    const base = RUNTIME_CONFIG.wsUrl;
    if (!auth) return base;
    // token 走 query, 后端在 upgrade 时校验
    return base + (base.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(auth.accessToken);
  }

  /** 启动 (自动重连) */
  start() {
    this.closed = false;
    this.connect();
  }

  /** 主动关闭 (不会重连) */
  stop() {
    this.closed = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.close(1000, 'client stop');
      this.ws = null;
    }
  }

  private setStatus(status: ConnectionStatus) {
    this.statusListeners.forEach((cb) => cb(status));
  }

  onStatus(cb: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(cb);
    return () => this.statusListeners.delete(cb);
  }

  on<T = unknown>(type: WsEventType, handler: (event: WsEvent<T>) => void): () => void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(handler as unknown as EventHandler);
    return () => {
      this.listeners.get(type)?.delete(handler as unknown as EventHandler);
    };
  }

  private connect() {
    if (this.closed) return;
    this.setStatus('connecting');
    try {
      this.ws = new WebSocket(this.url);
    } catch (err) {
       
      console.warn('[WsClient] 创建连接失败, 将重试', err);
      this.scheduleReconnect();
      return;
    }
    this.connectTimer = window.setTimeout(() => {
      if (this.ws?.readyState !== WebSocket.OPEN) {
         
        console.warn('[WsClient] 连接超时, 主动关闭并重试');
        this.ws?.close();
      }
    }, this.connectTimeoutMs);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.clearConnectTimer();
      this.setStatus('connected');
      this.startHeartbeat();
    };
    this.ws.onmessage = (e) => {
      this.handleMessage(e.data);
    };
    this.ws.onerror = (e) => {
       
      console.warn('[WsClient] error', e);
    };
    this.ws.onclose = (e) => {
      this.clearTimers();
      this.setStatus('disconnected');
      if (!this.closed && e.code !== 1000) {
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect() {
    this.reconnectAttempts += 1;
    const base = Math.min(this.maxBackoffMs, 1000 * Math.pow(2, this.reconnectAttempts));
    const jitter = Math.floor(Math.random() * 500);
    const delay = base + jitter;
     
    console.info(`[WsClient] ${delay}ms 后重连 (第 ${this.reconnectAttempts} 次)`);
    setTimeout(() => this.connect(), delay);
  }

  private startHeartbeat() {
    this.clearHeartbeatTimer();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        } catch {
          /* ignore */
        }
      }
    }, this.heartbeatMs);
  }

  private clearTimers() {
    this.clearHeartbeatTimer();
    this.clearConnectTimer();
  }
  private clearHeartbeatTimer() {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
  private clearConnectTimer() {
    if (this.connectTimer !== null) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
  }

  private handleMessage(raw: unknown) {
    let evt: WsEvent;
    try {
      evt = JSON.parse(String(raw)) as WsEvent;
    } catch {
      return;
    }
    if (!evt.type) return;
    const set = this.listeners.get(evt.type);
    if (set) {
      set.forEach((h) => {
        try {
          h(evt);
        } catch (err) {
           
          console.error('[WsClient] handler error', err);
        }
      });
    }
  }

  send<T>(type: string, payload: T) {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type, payload, ts: Date.now() }));
    return true;
  }
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

// 全局单例
let singleton: WsClient | null = null;
export function getWsClient(): WsClient {
  if (!singleton) singleton = new WsClient();
  return singleton;
}
