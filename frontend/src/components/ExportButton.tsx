/**
 * P11-2 通用导出按钮
 * - 一次提供 CSV + Excel 两种格式
 * - 用 Dropdown, 适合工单/告警/QA/知识库等多个列表页
 */
import { useState } from 'react';
import { Button, Dropdown, message, Tooltip } from 'antd';
import { DownOutlined, FileExcelOutlined, FileTextOutlined, DownloadOutlined } from '@ant-design/icons';
import { exportCSV, exportXLSX, toRows, timestampedName, type CellValue } from '../utils/export';

export interface ColumnDef<T> {
  title: string;
  key: keyof T | string;
  render?: (row: T) => CellValue;
}

interface Props<T> {
  /** 文件名前缀, 例如 "工单列表" */
  prefix: string;
  /** Excel sheet 名 */
  sheetName: string;
  /** 表格列定义 */
  columns: ColumnDef<T>[];
  /** 待导出的数据 (通常来自 useWorkOrders()/useAlerts() 等) */
  data: T[];
  /** 自定义过滤 (例如排除系统字段) */
  filter?: (rows: T[]) => T[];
  /** 按钮尺寸 */
  size?: 'small' | 'middle' | 'large';
  /** 自定义文案 */
  label?: string;
}

export function ExportButton<T>({ prefix, sheetName, columns, data, filter, size = 'small', label = '导出' }: Props<T>) {
  const [loading, setLoading] = useState(false);

  const handle = async (format: 'csv' | 'xlsx') => {
    setLoading(true);
    try {
      const rows = filter ? filter(data) : data;
      if (rows.length === 0) {
        message.info('没有可导出的数据');
        return;
      }
      const { headers, bodyRows } = (() => {
        const headers = columns.map((c) => c.title);
        const bodyRows = toRows(rows, headers, (item) =>
          columns.map((c) => {
            if (c.render) return c.render(item);
            // 没 render 时, 通过 keyof 读取; 任意 keyof 都能编译通过
            const val = (item as unknown as Record<string, unknown>)[c.key as string];
            return (val ?? null) as CellValue;
          }),
        );
        return { headers, bodyRows };
      })();
      const name = timestampedName(prefix);
      if (format === 'csv') {
        exportCSV(name, headers, bodyRows);
        message.success(`已导出 ${rows.length} 条到 CSV`);
      } else {
        exportXLSX(name, sheetName, headers, bodyRows);
        message.success(`已导出 ${rows.length} 条到 Excel`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dropdown
      menu={{
        items: [
          { key: 'xlsx', label: 'Excel (.xls)', icon: <FileExcelOutlined />, onClick: () => handle('xlsx') },
          { key: 'csv', label: 'CSV (.csv)', icon: <FileTextOutlined />, onClick: () => handle('csv') },
        ],
      }}
      placement="bottomRight"
    >
      <Tooltip title={`导出当前 ${data.length} 条数据`}>
        <Button size={size} loading={loading} icon={<DownloadOutlined />}>
          {label} <DownOutlined style={{ fontSize: 10, marginLeft: 2 }} />
        </Button>
      </Tooltip>
    </Dropdown>
  );
}
