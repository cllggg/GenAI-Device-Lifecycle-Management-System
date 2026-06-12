/**
 * Settings 页面静态数据
 *  - 通知路由默认矩阵
 *  - 登录审计 mock
 *  - 部门选项 / 模型选项等
 */
import type { AlertLevel } from '../../types';
import { ALERT_LEVEL_LABEL_BILINGUAL } from '../../constants/alertLevel';

export interface NotifyChannelRow {
  key: string;
  level: string;
  app: boolean;
  email: boolean;
  sms: boolean;
}

const DEFAULT_NOTIFY_MATRIX: Record<AlertLevel, { app: boolean; email: boolean; sms: boolean }> = {
  critical: { app: true, email: true, sms: true },
  warning:  { app: true, email: true, sms: false },
  info:     { app: true, email: false, sms: false },
};

const ORDER: AlertLevel[] = ['critical', 'warning', 'info'];

/** 从共享字典 + 默认矩阵派生 (避免硬编码 label) */
export const NOTIFY_DEFAULT_ROWS: NotifyChannelRow[] = ORDER.map((level, i) => ({
  key: String(i + 1),
  level: ALERT_LEVEL_LABEL_BILINGUAL[level],
  ...DEFAULT_NOTIFY_MATRIX[level],
}));

export const NOTIFY_LEVEL_COLORS: Record<string, string> = {
  '1': 'red',
  '2': 'orange',
  '3': 'blue',
};

export interface LoginRecord {
  time: string;
  ip: string;
  device: string;
  status: '成功' | '失败';
}

export const MOCK_LOGIN_RECORDS: LoginRecord[] = [
  { time: '2024-03-22 10:45:12', ip: '192.168.1.52',  device: 'Chrome / Windows', status: '成功' },
  { time: '2024-03-21 14:20:05', ip: '192.168.1.52',  device: 'Chrome / Windows', status: '成功' },
  { time: '2024-03-20 09:12:33', ip: '172.16.5.122',  device: 'Edge / Windows',   status: '成功' },
];

export const DEPT_OPTIONS = [
  { value: 'om',   label: '运维工程部' },
  { value: 'prod', label: '生产计划部' },
  { value: 'qa',   label: '品质管理部' },
];

export const MODEL_OPTIONS = [
  { value: 'qwen-72b-chat', label: 'Qwen-72B-Chat (工厂私有化部署)' },
  { value: 'llama-3-70b',   label: 'Llama-3-70B-Instruct (高性能模式)' },
  { value: 'gpt-4o',        label: 'GPT-4o (云端应急备份)' },
];

export const LANG_OPTIONS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en-US', label: 'English' },
  { value: 'ja-JP', label: '日本語' },
];

export const REFRESH_OPTIONS = [
  { value: '1s',  label: '1 秒' },
  { value: '5s',  label: '5 秒' },
  { value: '30s', label: '30 秒' },
];

/** 0-23 小时选项 */
export const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => ({
  value: i.toString(),
  label: `${i}:00`,
}));
