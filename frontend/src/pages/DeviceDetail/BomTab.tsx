import React from 'react';
import { Table, Button, Tag } from 'antd';
import { Plus } from 'lucide-react';
import { MOCK_BOM, type BomRow } from './utils';

/**
 * 物料清单 (BOM) Tab
 *  - 展示关键部件的型号/规格/库存
 *  - 库存状态用 Tag 颜色区分 (normal=green, warning=orange, critical=red)
 */
export const BomTab: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-bold text-slate-800">关键部件清单</h3>
        <Button type="primary" ghost icon={<Plus size={16} />}>添加部件</Button>
      </div>
      <Table<BomRow>
        pagination={false}
        dataSource={MOCK_BOM}
        columns={[
          { title: '部件名称', dataIndex: 'part', key: 'part', render: text => <span className="font-medium">{text}</span> },
          { title: '型号规格', dataIndex: 'model', key: 'model', render: (text, record) => (
            <div>
              <div>{text}</div>
              <div className="text-xs text-slate-400">{record.spec}</div>
            </div>
          )},
          { title: '实时库存', dataIndex: 'stock', key: 'stock', render: (stock, record) => (
            <div>
              <span className="font-mono">{stock}</span>
              <Tag color={
                record.status === 'normal' ? 'green' :
                record.status === 'warning' ? 'orange' : 'red'
              } className="!ml-2">
                {record.status === 'normal' ? '充足' : record.status === 'warning' ? '偏低' : '缺货'}
              </Tag>
            </div>
          )},
          { title: '操作', key: 'action', render: () => <Button type="link">详情</Button> },
        ]}
      />
    </div>
  );
};
