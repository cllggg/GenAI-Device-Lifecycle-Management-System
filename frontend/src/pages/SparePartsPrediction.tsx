import React, { useState } from 'react';
import { Table, Button, Tag, Alert, Modal, Steps, message } from 'antd';
import { ShoppingCart, FileText, Package, Clock, Bot, User } from 'lucide-react';

const SparePartsPrediction: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<any>(null);
  const [purchaseStatus, setPurchaseStatus] = useState<Record<string, string>>({});

  const data = [
    { key: '1', partName: '主轴轴承 SKF-6004', device: 'CNC-001 立式加工中心', remainingLife: '7 天', status: 'critical', stock: 0, price: '¥ 1,280', supplier: 'SKF 中国' },
    { key: '2', partName: '伺服电机编码器', device: 'ROBOT-03 协作机器人', remainingLife: '45 天', status: 'warning', stock: 2, price: '¥ 3,500', supplier: '发那科' },
    { key: '3', partName: '液压滤芯', device: 'PRESS-05 压力机', remainingLife: '12 天', status: 'critical', stock: 5, price: '¥ 450', supplier: '派克汉尼份' },
  ];

  const handleApprove = (key: string) => {
    setPurchaseStatus(prev => ({ ...prev, [key]: 'ordered' }));
    message.success('采购申请已提交至 ERP 系统');
    setIsModalOpen(false);
  };

  const columns = [
    { title: '备件名称', dataIndex: 'partName', key: 'partName' },
    { title: '关联设备', dataIndex: 'device', key: 'device' },
    { title: '预计剩余寿命', dataIndex: 'remainingLife', key: 'remainingLife' },
    { 
      title: '库存状态', 
      dataIndex: 'stock', 
      key: 'stock',
      render: (stock: number, record: any) => {
        const status = purchaseStatus[record.key];
        if (status === 'ordered') return <Tag color="blue" icon={<Clock size={12} className="inline mr-1" />}>已下单</Tag>;
        return stock === 0 ? <Tag color="red">缺货</Tag> : <Tag color="green">库存: {stock}</Tag>;
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => {
        const status = purchaseStatus[record.key];
        if (status === 'ordered') return <Button type="link" disabled>等待到货</Button>;
        return (
          <Button 
            type="primary" 
            ghost
            icon={<FileText size={14} />} 
            onClick={() => {
              setSelectedPart(record);
              setIsModalOpen(true);
            }}
          >
            查看采购草案
          </Button>
        );
      }
    }
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">备件需求预测</h1>
      <Alert 
        title="GenAI 智能采购建议" 
        description={
          <div>
            有 3 个关键备件预计在 14 天内耗尽。其中 1 个项目目前缺货。
            <span className="font-bold text-primary ml-1 cursor-pointer hover:underline">系统已根据历史提前期自动生成 1 份采购草案。</span>
          </div>
        }
        type="warning" 
        showIcon 
        className="mb-4"
      />
      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <Table columns={columns} dataSource={data} />
      </div>

      <Modal
        title={
          <div className="flex items-center gap-2 text-primary">
            <ShoppingCart size={18} />
            <span>自动采购申请草案</span>
          </div>
        }
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={[
          <Button key="back" onClick={() => setIsModalOpen(false)}>
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={() => handleApprove(selectedPart?.key)}>
            批准并提交 ERP
          </Button>,
        ]}
        width={600}
      >
        {selectedPart && (
          <div className="space-y-6 py-4">
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-100 space-y-3">
              <div className="flex justify-between">
                <span className="text-slate-500">备件名称:</span>
                <span className="font-medium">{selectedPart.partName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">建议采购量:</span>
                <span className="font-medium">10 件 (基于 3 个月消耗量)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">预估单价:</span>
                <span className="font-medium">{selectedPart.price}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">推荐供应商:</span>
                <span className="font-medium">{selectedPart.supplier}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-lg font-bold">
                <span>预估总额:</span>
                <span className="text-primary">¥ 12,800</span>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-700 mb-4">流程追踪</h4>
              <Steps
                size="small"
                current={1}
                items={[
                  { title: '寿命到期预警', icon: <Clock size={16} /> },
                  { title: 'AI 草案生成', icon: <Bot size={16} /> },
                  { title: '人工审核', icon: <User size={16} /> },
                  { title: 'ERP 下单', icon: <Package size={16} /> },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SparePartsPrediction;
