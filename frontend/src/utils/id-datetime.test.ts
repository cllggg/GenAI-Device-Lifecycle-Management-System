/**
 * Step 2.2 utils/id + utils/datetime 单元测试
 */
import { describe, it, expect } from 'vitest';
import { genId, businessId, uuidLite } from './id';
import { nowISO, nowMinute, nowDate, ymdCompact, toMinute, toDate as toDateStr, secondsToClock } from './datetime';

describe('utils/id', () => {
  it('genId 包含 prefix 与时间戳段', () => {
    const id = genId('evt');
    expect(id.startsWith('evt-')).toBe(true);
    expect(id.split('-').length).toBeGreaterThanOrEqual(3);
  });

  it('genId 多次调用不冲突', () => {
    const set = new Set<string>();
    for (let i = 0; i < 100; i++) set.add(genId('k'));
    expect(set.size).toBe(100);
  });

  it('businessId 格式: PREFIX-YYYYMMDD-NN', () => {
    const d = new Date('2026-06-11T10:00:00');
    expect(businessId('WO', 1, d)).toBe('WO-20260611-01');
    expect(businessId('WO', 99, d)).toBe('WO-20260611-99');
  });

  it('uuidLite 长度 >= 8', () => {
    const id = uuidLite();
    expect(id.length).toBeGreaterThanOrEqual(8);
  });
});

describe('utils/datetime', () => {
  it('nowMinute 形如 "YYYY-MM-DD HH:MM"', () => {
    expect(nowMinute()).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  it('nowDate 形如 "YYYY-MM-DD"', () => {
    expect(nowDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('nowISO 形如 ISO', () => {
    expect(nowISO()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('ymdCompact 形如 "YYYYMMDD"', () => {
    expect(ymdCompact(new Date('2026-01-05T00:00:00'))).toBe('20260105');
  });

  it('toMinute / toDate 接受 Date / string / number', () => {
    const ref = '2026-06-11T14:23:00';
    expect(toMinute(ref)).toBe('2026-06-11 14:23');
    expect(toDateStr(ref)).toBe('2026-06-11');
    expect(toMinute(new Date(ref))).toBe('2026-06-11 14:23');
    expect(toMinute(new Date(ref).getTime())).toBe('2026-06-11 14:23');
  });

  it('secondsToClock 边界', () => {
    expect(secondsToClock(0)).toBe('0s');
    expect(secondsToClock(45)).toBe('45s');
    expect(secondsToClock(125)).toBe('02m 05s');
    expect(secondsToClock(3725)).toBe('1h 02m');
    expect(secondsToClock(90000)).toBe('1d 1h');
  });
});
