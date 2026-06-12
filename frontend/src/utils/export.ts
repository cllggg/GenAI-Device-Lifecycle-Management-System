/**
 * P11-2 通用报表导出工具
 * - 支持 CSV (RFC 4180) 和 Excel (HTML 表格, Excel 打开即识别, 无需 xlsx 库)
 * - 纯前端实现, 零依赖, 包体不增加
 */

export type CellValue = string | number | boolean | Date | null | undefined;

function escapeCSV(val: CellValue): string {
  if (val === null || val === undefined) return '';
  const s = val instanceof Date ? val.toISOString() : String(val);
  // 含 , " 换行 → 加双引号并把内部 " 替换为 ""
  if (/[",\n\r]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/** 导出为 CSV 文件 */
export function exportCSV(filename: string, headers: string[], rows: CellValue[][]) {
  const lines: string[] = [];
  lines.push(headers.map(escapeCSV).join(','));
  for (const r of rows) {
    lines.push(r.map(escapeCSV).join(','));
  }
  // Excel 友好: UTF-8 BOM, 否则中文会乱码
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, ensureExt(filename, '.csv'));
}

/** 导出为 Excel (HTML 表格) - Excel 打开即识别, 无需 xlsx 库 */
export function exportXLSX(filename: string, sheetName: string, headers: string[], rows: CellValue[][]) {
  const styleTh = 'background:#2563EB;color:#fff;font-weight:600;padding:6px 10px;border:1px solid #1E40AF;text-align:left';
  const styleTd = 'padding:5px 10px;border:1px solid #E2E8F0';
  const thHTML = headers.map((h) => `<th style="${styleTh}">${escapeHTML(h)}</th>`).join('');
  const rowsHTML = rows
    .map(
      (r) =>
        '<tr>' +
        r.map((c) => `<td style="${styleTd}">${escapeHTML(c instanceof Date ? c.toLocaleString('zh-CN') : String(c ?? ''))}</td>`).join('') +
        '</tr>',
    )
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHTML(sheetName)}</title>
<style>table{border-collapse:collapse;font-family:'Microsoft YaHei','PingFang SC',sans-serif;font-size:12px}</style>
</head>
<body>
<table>
<thead><tr>${thHTML}</tr></thead>
<tbody>${rowsHTML}</tbody>
</table>
</body>
</html>`;
  const blob = new Blob([bom(), html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  triggerDownload(blob, ensureExt(filename, '.xls'));
}

function bom() { return '\uFEFF'; }

function ensureExt(name: string, ext: string): string {
  return name.toLowerCase().endsWith(ext) ? name : name + ext;
}

function escapeHTML(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

/** 把对象数组按 headers 顺序转成二维数组 */
export function toRows<T>(
  items: T[],
  _headers: string[],
  mapper: (item: T) => CellValue[],
): CellValue[][] {
  return items.map((it) => mapper(it));
}

/** 生成带日期时间戳的文件名 (避免覆盖) */
export function timestampedName(prefix: string): string {
  const d = new Date();
  const stamp = d.toISOString().replace(/[-:T]/g, '').slice(0, 14);
  return `${prefix}_${stamp}`;
}
