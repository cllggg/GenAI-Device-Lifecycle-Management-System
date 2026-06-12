import { describe, it, expect, vi, beforeEach } from 'vitest';
import { exportCSV, exportXLSX, toRows, timestampedName, type CellValue } from './export';

describe('export utilities', () => {
  beforeEach(() => {
    (global.URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = vi.fn(() => 'blob:mock');
    (global.URL as unknown as { revokeObjectURL: (s: string) => void }).revokeObjectURL = vi.fn();
    if (!HTMLAnchorElement.prototype.click) {
      // jsdom 已有, 这里只是占位
    }
  });

  it('exportCSV 应触发下载', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    exportCSV('test', ['A', 'B'], [[1, 2], [3, 4]]);
    expect(clickSpy).toHaveBeenCalled();
  });

  it('exportCSV 自动加扩展名', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    exportCSV('no-ext', ['X'], [['1']]);
    const anchor = clickSpy.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download.endsWith('.csv')).toBe(true);
  });

  it('exportXLSX 自动加 .xls 扩展名', () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    exportXLSX('report', '工单', ['字段'], [['值']]);
    const anchor = clickSpy.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download.endsWith('.xls')).toBe(true);
  });

  it('toRows 映射对象数组', () => {
    const items = [{ a: 1, b: 'x' }, { a: 2, b: 'y' }];
    const headers = ['A', 'B'];
    const rows = toRows(items, headers, (it) => [it.a, it.b]);
    expect(rows).toEqual([[1, 'x'], [2, 'y']]);
  });

  it('null/undefined 在 toRows 中会保留为原值', () => {
    const items: any[] = [{ a: null, b: undefined }];
    const rows: CellValue[][] = toRows(items, ['A', 'B'], (it) => [it.a, it.b]);
    expect(rows[0][0]).toBeNull();
    expect(rows[0][1]).toBeUndefined();
  });

  it('timestampedName 含前缀和时间戳', () => {
    const name = timestampedName('报表');
    expect(name.startsWith('报表_')).toBe(true);
    // 时间戳 14 位 (YYYYMMDDHHmmss)
    expect(name.replace('报表_', '').length).toBe(14);
  });
});
