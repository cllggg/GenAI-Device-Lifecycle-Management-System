/**
 * 设备部件静态配置 (从 DeviceTwin 抽离, 便于复用和 Fast Refresh)
 */
export const PART_NAMES: Record<string, string> = {
  spindle: '主轴单元',
  motor: '伺服电机',
  table: '工作台',
  controller: '数控系统',
  conveyor: '传送带',
  pump: '液压泵',
};

export const PART_HEALTH: Record<string, { temp: number; vibration: number; warning: boolean }> = {
  spindle: { temp: 68.5, vibration: 12.4, warning: true },
  motor: { temp: 42.1, vibration: 2.1, warning: false },
  table: { temp: 35.2, vibration: 1.8, warning: false },
  controller: { temp: 39.0, vibration: 0.5, warning: false },
};
