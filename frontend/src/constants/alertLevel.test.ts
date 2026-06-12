import { describe, it, expect } from 'vitest';
import {
  ALERT_LEVEL_COLOR,
  ALERT_LEVEL_LABEL,
  ALERT_LEVEL_LABEL_BILINGUAL,
  ALERT_LEVEL_LABEL_EN,
} from './alertLevel';

describe('alertLevel 共享字典', () => {
  it('4 个字典都覆盖 3 个级别 (critical/warning/info)', () => {
    for (const dict of [ALERT_LEVEL_LABEL, ALERT_LEVEL_COLOR, ALERT_LEVEL_LABEL_BILINGUAL, ALERT_LEVEL_LABEL_EN]) {
      expect(Object.keys(dict).sort()).toEqual(['critical', 'info', 'warning']);
    }
  });

  it('中文标签与 EN fallback 一一对应', () => {
    for (const level of Object.keys(ALERT_LEVEL_LABEL) as Array<keyof typeof ALERT_LEVEL_LABEL>) {
      expect(ALERT_LEVEL_LABEL_EN[level]).toBe(level.toUpperCase());
    }
  });

  it('bilingual 形式 = 中文 + 空格 + 英文 (Title Case)', () => {
    for (const level of Object.keys(ALERT_LEVEL_LABEL) as Array<keyof typeof ALERT_LEVEL_LABEL>) {
      // bilingual 形如 "紧急 (Critical)", 内部 EN fallback 形如 "CRITICAL"
      const titleCase = level[0].toUpperCase() + level.slice(1);
      expect(ALERT_LEVEL_LABEL_BILINGUAL[level]).toContain(ALERT_LEVEL_LABEL[level]);
      expect(ALERT_LEVEL_LABEL_BILINGUAL[level]).toContain(`(${titleCase})`);
    }
  });

  it('color 字典使用 antd Tag 预设颜色 (不写死十六进制)', () => {
    expect(ALERT_LEVEL_COLOR.critical).toBe('error');
    expect(ALERT_LEVEL_COLOR.warning).toBe('warning');
    expect(ALERT_LEVEL_COLOR.info).toBe('processing');
  });
});
