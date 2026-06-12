import type { AlertLevel } from '../types';

/**
 * P-rev 2.4: 告警级别共享字典
 *  - Dashboard 表格级别列: critical/warning/info → antd Tag 颜色 + 中文标签
 *  - Settings 通知路由: 默认行 (Critical/Warning/Info) 中文标签
 *  - AssetMonitor 等: 任何需要"alert level → label/color"的地方
 *
 * 抽出模块顶避免重复 Record<AlertLevel, ...> 内联字面量
 */
export const ALERT_LEVEL_LABEL: Record<AlertLevel, string> = {
  critical: '紧急',
  warning: '警告',
  info: '提示',
};

/** antd Tag 颜色 (与 dashboard 原本一致) */
export const ALERT_LEVEL_COLOR: Record<AlertLevel, string> = {
  critical: 'error',
  warning: 'warning',
  info: 'processing',
};

/**
 * 在 Settings 通知路由里, 用户友好度比纯中文高 (中英双语)
 * 格式: "紧急 (Critical)"
 */
export const ALERT_LEVEL_LABEL_BILINGUAL: Record<AlertLevel, string> = {
  critical: '紧急 (Critical)',
  warning: '警告 (Warning)',
  info: '提示 (Info)',
};

/** 内部使用的英文大写 label (用于 fallback) */
export const ALERT_LEVEL_LABEL_EN: Record<AlertLevel, string> = {
  critical: 'CRITICAL',
  warning: 'WARNING',
  info: 'INFO',
};
