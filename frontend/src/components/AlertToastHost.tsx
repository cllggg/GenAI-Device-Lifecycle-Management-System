/**
 * P11-1 实时告警 Toast
 * 订阅 simulation:alert 事件, 在屏幕右上角弹出堆叠通知
 */
import { useEffect, useState, useCallback } from 'react';
import { on } from '../copilot/events';
import type { AlertItem } from '../types';

interface ToastItem {
  id: string;
  alert: AlertItem;
  ts: number;
}

const AUTO_CLOSE_MS = 5500;

const ICON_BY_LEVEL: Record<string, string> = {
  critical: '🚨',
  warning: '⚠️',
  info: 'ℹ️',
};

const COLOR_BY_LEVEL: Record<string, { bg: string; border: string }> = {
  critical: { bg: 'rgba(239, 68, 68, 0.95)', border: '#dc2626' },
  warning: { bg: 'rgba(245, 158, 11, 0.95)', border: '#d97706' },
  info: { bg: 'rgba(59, 130, 246, 0.95)', border: '#2563eb' },
};

export function AlertToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  const close = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const off = on('simulation:alert', (payload: unknown) => {
      const alert = payload as AlertItem;
      const id = `t-${alert.key}`;
      setItems((prev) => [{ id, alert, ts: Date.now() }, ...prev].slice(0, 4));
      // 严重告警发出短促提示音
      if (alert.level === 'critical') {
        try {
          const ctx = new (window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.value = 880;
          gain.gain.value = 0.04;
          osc.connect(gain).connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.12);
          osc.onended = () => ctx.close();
        } catch { /* ignore audio errors */ }
      }
      setTimeout(() => close(id), AUTO_CLOSE_MS);
    });
    return off;
  }, [close]);

  if (items.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 80,
        right: 20,
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        maxWidth: 360,
        pointerEvents: 'none',
      }}
    >
      {items.map((t) => {
        const c = COLOR_BY_LEVEL[t.alert.level] ?? COLOR_BY_LEVEL.info;
        return (
          <div
            key={t.id}
            onClick={() => close(t.id)}
            style={{
              background: c.bg,
              color: '#fff',
              border: `1px solid ${c.border}`,
              borderRadius: 10,
              padding: '12px 14px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
              cursor: 'pointer',
              pointerEvents: 'auto',
              animation: 'slideInRight 0.28s ease-out',
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
            }}
          >
            <span style={{ fontSize: 20, lineHeight: 1 }}>{ICON_BY_LEVEL[t.alert.level] ?? '🔔'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, opacity: 0.85, marginBottom: 2 }}>
                {t.alert.device} · 实时告警
              </div>
              <div style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.45 }}>
                {t.alert.message}
              </div>
            </div>
            <span style={{ fontSize: 16, opacity: 0.7, marginLeft: 4 }}>×</span>
          </div>
        );
      })}
      <style>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
