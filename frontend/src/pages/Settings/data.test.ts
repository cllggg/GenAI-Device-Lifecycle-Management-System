import { describe, it, expect } from 'vitest';
import {
  NOTIFY_DEFAULT_ROWS, NOTIFY_LEVEL_COLORS, MOCK_LOGIN_RECORDS,
  DEPT_OPTIONS, MODEL_OPTIONS, LANG_OPTIONS, REFRESH_OPTIONS, HOUR_OPTIONS,
} from './data';

describe('NOTIFY_DEFAULT_ROWS', () => {
  it('3 行 (紧急/警告/提示)', () => {
    expect(NOTIFY_DEFAULT_ROWS).toHaveLength(3);
    expect(NOTIFY_DEFAULT_ROWS.map(r => r.key)).toEqual(['1', '2', '3']);
  });

  it('每行渠道布尔字段齐全', () => {
    NOTIFY_DEFAULT_ROWS.forEach(r => {
      expect(typeof r.app).toBe('boolean');
      expect(typeof r.email).toBe('boolean');
      expect(typeof r.sms).toBe('boolean');
    });
  });

  it('紧急级别三渠道全开', () => {
    const critical = NOTIFY_DEFAULT_ROWS[0];
    expect(critical.app).toBe(true);
    expect(critical.email).toBe(true);
    expect(critical.sms).toBe(true);
  });

  it('提示级别仅 app 开启', () => {
    const info = NOTIFY_DEFAULT_ROWS[2];
    expect(info.app).toBe(true);
    expect(info.email).toBe(false);
    expect(info.sms).toBe(false);
  });
});

describe('NOTIFY_LEVEL_COLORS', () => {
  it('3 种颜色齐全 (red/orange/blue)', () => {
    expect(Object.keys(NOTIFY_LEVEL_COLORS).sort()).toEqual(['1', '2', '3']);
  });
});

describe('MOCK_LOGIN_RECORDS', () => {
  it('至少 3 条记录', () => {
    expect(MOCK_LOGIN_RECORDS.length).toBeGreaterThanOrEqual(3);
  });

  it('每条记录字段齐全', () => {
    MOCK_LOGIN_RECORDS.forEach(r => {
      expect(r.time).toBeTruthy();
      expect(r.ip).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
      expect(r.device).toBeTruthy();
      expect(['成功', '失败']).toContain(r.status);
    });
  });
});

describe('options 数组', () => {
  it('DEPT_OPTIONS 至少 3 个部门', () => {
    expect(DEPT_OPTIONS.length).toBeGreaterThanOrEqual(3);
  });

  it('MODEL_OPTIONS 含 Qwen/Llama/GPT-4o', () => {
    const values = MODEL_OPTIONS.map(o => o.value);
    expect(values).toContain('qwen-72b-chat');
    expect(values).toContain('llama-3-70b');
    expect(values).toContain('gpt-4o');
  });

  it('LANG_OPTIONS 三种语言', () => {
    expect(LANG_OPTIONS.map(o => o.value)).toEqual(['zh-CN', 'en-US', 'ja-JP']);
  });

  it('REFRESH_OPTIONS 三档频率', () => {
    expect(REFRESH_OPTIONS.map(o => o.value)).toEqual(['1s', '5s', '30s']);
  });

  it('HOUR_OPTIONS 0-23 共 24 项', () => {
    expect(HOUR_OPTIONS).toHaveLength(24);
    expect(HOUR_OPTIONS[0].value).toBe('0');
    expect(HOUR_OPTIONS[23].value).toBe('23');
    expect(HOUR_OPTIONS[12].label).toBe('12:00');
  });
});
