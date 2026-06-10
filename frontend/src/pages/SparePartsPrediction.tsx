import React, { useState } from 'react';
import { Table, Button, Tag, Alert, Modal, Steps, message, Space, Tooltip } from 'antd';
import { ShoppingCart, FileText, Package, Clock, Bot, User, Download, Mail, Send } from 'lucide-react';
import { useParts, useStore } from '../store';
import type { SparePart, PurchaseStatus } from '../types';

const SparePartsPrediction: React.FC = () => {
  const parts = useParts();
  const { setPartPurchase } = useStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);

  // 导出 CSV
  const handleExportCSV = () => {
    const headers = ['备件编号', '备件名称', '关联设备', '剩余寿命(天)', '库存', '预估单价', '预估总额', '推荐供应商', '建议采购量'];
    const rows = parts.map(p => [
      p.key, p.partName, p.device, p.remainingLife,
      p.stock, p.price, p.estimatedTotal ?? '', p.supplier, p.suggestedQty ?? '',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `备件采购清单_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    message.success(`已导出 ${parts.length} 项备件采购清单`);
  };

  // 一键发邮件给供应商
  const handleEmailVendor = (part?: SparePart) => {
    const list = part ? [part] : parts.filter(p => p.purchase !== 'ordered' && p.purchase !== 'arrived');
    if (list.length === 0) {
      message.info('没有需要发送询价的备件');
      return;
    }
    const summary = list.map(p => `  • ${p.partName} × ${p.suggestedQty ?? 10} 件 (单价 ${p.price})`).join('\n');
    const subject = encodeURIComponent(`[询价] 设备备件采购需求 - ${new Date().toISOString().slice(0, 10)}`);
    const body = encodeURIComponent(
      `尊敬的供应商：\n\n我们有以下备件采购需求，请贵司在 2 个工作日内回复报价及交期：\n\n${summary}\n\n—— GenAI-ELM 采购系统\n${new Date().toLocaleString('zh-CN')}`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
    message.success(`询价邮件草稿已生成 (${list.length} 项)`);
  };

  const handleApprove = (key: string, status: PurchaseStatus) => {
    setPartPurchase(key, status);
    message.success(status === 'ordered' ? '采购申请已提交至 ERP 系统' : '操作成功');
    setIsModalOpen(false);
  };

  const criticalCount = parts.filter(p => p.status === 'critical').length;
  const outOfStock = parts.filter(p => p.stock === 0).length;

  const columns = [
    { title: '备件名称', dataIndex: 'partName', key: 'partName' },
    { title: '关联设备', dataIndex: 'device', key: 'device' },
    { title: '预计剩余寿命', dataIndex: 'remainingLife', key: 'remainingLife' },
    {
      title: '库存状态', key: 'stock',
      render: (_: any, record: SparePart) => {
        if (record.purchase === 'ordered') return <Tag color="blue" icon={<Clock size={12} className="inline mr-1" />}>已下单</Tag>;
        if (record.purchase === 'arrived') return <Tag color="green" icon={<Package size={12} className="inline mr-1" />}>已到货</Tag>;
        return record.stock === 0
          ? <Tag color="red">缺货</Tag>
          : <Tag color="green">库存: {record.stock}</Tag>;
      },
    },
    {
      title: '预估金额', dataIndex: 'estimatedTotal', key: 'estimatedTotal',
      render: (text?: string) => text ? <span className="font-mono text-slate-700">{text}</span> : '-',
    },
    {
      title: '操作', key: 'action',
      render: (_: any, record: SparePart) => {
        if (record.purchase === 'ordered') return <Button type="link" disabled>等待到货</Button>;
        if (record.purchase === 'arrived') return <Button type="link" disabled>已到货入库</Button>;
        return (
          <Space size="small">
            <Tooltip title="一键发送询价邮件给供应商">
              <Button
                type="default" size="small" icon={<Mail size={14} />}
                onClick={() => handleEmailVendor(record)}
              >
                询价
              </Button>
            </Tooltip>
            <Button
              type="primary" ghost size="small" icon={<FileText size={14} />}
              onClick={() => { setSelectedPart(record); setIsModalOpen(true); }}
            >
              采购草案
            </Button>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">备件需求预测</h1>
        <Space>
          <Button icon={<Download size={16} />} onClick={handleExportCSV}>
            导出 CSV
          </Button>
          <Button type="primary" icon={<Send size={16} />} onClick={() => handleEmailVendor()}>
            一键发送询价邮件
          </Button>
        </Space>
      </div>
      <Alert
        title="GenAI 智能采购建议"
        description={
          <div>
            有 <b className="text-warning">{criticalCount}</b> 个关键备件预计在 14 天内耗尽。
            其中 <b className="text-danger">{outOfStock}</b> 个项目目前缺货。
            <span className="font-bold text-primary ml-1 cursor-pointer hover:underline">
              系统已根据历史提前期自动生成 {parts.filter(p => !p.purchase).length} 份采购草案。
            </span>
          </div>
        }
        type="warning" showIcon className="mb-4"
      />
      <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
        <Table columns={columns} dataSource={parts} rowKey="key" pagination={false} />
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
          <Button key="back" onClick={() => setIsModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={() => selectedPart && handleApprove(selectedPart.key, 'ordered')}>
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
                <span className="font-medium">{selectedPart.suggestedQty ?? 10} 件 (基于 3 个月消耗量)</span>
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
                <span className="text-primary">{selectedPart.estimatedTotal ?? '¥ 12,800'}</span>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-700 mb-4">流程追踪</h4>
              <Steps
                size="small" current={1}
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
