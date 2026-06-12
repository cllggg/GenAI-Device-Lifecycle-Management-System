import React, { useState } from 'react';
import { Table, Button, Tag, Alert, Modal, Steps, message, Space, Tooltip, Popover, Timeline, Descriptions } from 'antd';
import { ShoppingCart, FileText, Package, Clock, Bot, User, Download, Mail, Send, Wrench, Link2, Truck, CheckCircle2, XCircle, FileCheck, History } from 'lucide-react';
import { useParts, useStore } from '../store/selectors';
import type { SparePart, PurchaseStatus, PurchaseStage } from '../types';
import { partReservedQty } from '../utils/linkage';

const STAGE_FLOW: PurchaseStage[] = ['draft', 'approved', 'submitted', 'confirmed', 'shipping', 'arrived'];
const STAGE_LABEL: Record<PurchaseStage, string> = {
  draft: 'AI 草案', approved: '人工审核', submitted: '提交 ERP', confirmed: '供应商确认', shipping: '运输中', arrived: '到货入库', rejected: '已驳回',
};
const STAGE_ICON: Record<PurchaseStage, React.ReactNode> = {
  draft: <Bot size={14} />, approved: <User size={14} />, submitted: <FileCheck size={14} />,
  confirmed: <CheckCircle2 size={14} />, shipping: <Truck size={14} />, arrived: <Package size={14} />, rejected: <XCircle size={14} />,
};

const SparePartsPrediction: React.FC = () => {
  const parts = useParts();
  const { setPartPurchase, state, upsertPurchaseOrder, advancePurchaseStage } = useStore();
  const workOrders = state.workOrders;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<SparePart | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [trackingPart, setTrackingPart] = useState<SparePart | null>(null);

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
    const part = parts.find(p => p.key === key);
    if (!part) return;
    // P3-2 启动全流程订单
    if (status === 'ordered' && !part.purchaseOrder) {
      const unitPrice = Number(String(part.price).replace(/[^\d.]/g, '')) || 0;
      const qty = part.suggestedQty ?? 10;
      const now = new Date();
      const expected = new Date(now.getTime() + 5 * 24 * 3600 * 1000);
      upsertPurchaseOrder(key, {
        qty,
        unitPrice,
        totalAmount: qty * unitPrice,
        expectedArrival: expected.toISOString().slice(0, 10),
        currentStage: 'draft',
        timeline: [
          { time: now.toISOString().slice(0, 16).replace('T', ' '), stage: 'draft', operator: 'AI 助手', note: '基于寿命预测自动生成草案' },
        ],
      });
      // 立即推进到 submitted (批准即提交)
      setTimeout(() => {
        advancePurchaseStage(key, 'submitted', '经理审核通过，已提交 ERP', '当前用户');
        message.success(`采购申请已提交至 ERP (订单号 ${part.purchaseOrder?.orderNo ?? 'PO-生成中'})`);
      }, 200);
    } else {
      setPartPurchase(key, status);
      message.success('操作成功');
    }
    setIsModalOpen(false);
  };

  /** 模拟 ERP 反馈：把当前阶段推进到下一阶段 */
  const simulateErpNext = (key: string) => {
    const part = parts.find(p => p.key === key);
    if (!part?.purchaseOrder) return;
    const currentIdx = STAGE_FLOW.indexOf(part.purchaseOrder.currentStage);
    if (currentIdx < 0 || currentIdx >= STAGE_FLOW.length - 1) {
      message.info('已是最终阶段');
      return;
    }
    const next = STAGE_FLOW[currentIdx + 1];
    const note = next === 'confirmed' ? '供应商回复已确认' :
                 next === 'shipping' ? '已发货，运单号 SF1234567890' :
                 next === 'arrived' ? '仓库已签收入库' : '推进到下一阶段';
    advancePurchaseStage(key, next, note, next === 'arrived' ? '仓库管理员' : 'ERP 同步');
    message.success(`已推进到「${STAGE_LABEL[next]}」`);
  };

  /** 计算当前阶段索引（用于 Steps 渲染）*/
  const stageIndex = (stage: PurchaseStage | undefined): number => {
    if (!stage || stage === 'rejected') return -1;
    return STAGE_FLOW.indexOf(stage);
  };

  const criticalCount = parts.filter(p => p.status === 'critical').length;
  const outOfStock = parts.filter(p => p.stock === 0).length;

  const columns = [
    { title: '备件名称', dataIndex: 'partName', key: 'partName' },
    { title: '关联设备', dataIndex: 'device', key: 'device' },
    { title: '预计剩余寿命', dataIndex: 'remainingLife', key: 'remainingLife' },
    {
      title: '库存状态', key: 'stock',
      render: (_: unknown, record: SparePart) => {
        if (record.purchase === 'ordered') return <Tag color="blue" icon={<Clock size={12} className="inline mr-1" />}>已下单</Tag>;
        if (record.purchase === 'arrived') return <Tag color="green" icon={<Package size={12} className="inline mr-1" />}>已到货</Tag>;
        return record.stock === 0
          ? <Tag color="red">缺货</Tag>
          : <Tag color="green">库存: {record.stock}</Tag>;
      },
    },
    {
      title: '工单预留', key: 'reserved',
      width: 140,
      render: (_: unknown, record: SparePart) => {
        const reserved = partReservedQty(record.key, workOrders);
        if (reserved.total === 0) {
          return <span className="text-slate-300 text-xs">-</span>;
        }
        const available = Math.max(0, record.stock - reserved.total);
        const content = (
          <div className="text-xs space-y-1 max-w-xs">
            <div className="font-medium text-slate-700 mb-1">被以下工单预留：</div>
            {reserved.byOrders.map(o => (
              <div key={o.workOrderId} className="flex items-center gap-2 text-slate-600">
                <Link2 size={10} className="text-cyan-500" />
                <span className="font-mono">{o.workOrderId}</span>
                <Tag className="text-[10px] mr-0 ml-auto" color={
                  o.status === 'pending' ? 'default' :
                  o.status === 'assigned' ? 'cyan' :
                  o.status === 'in_progress' ? 'processing' :
                  o.status === 'verified' ? 'gold' : 'default'
                }>{o.status}</Tag>
                <span className="text-cyan-600 font-medium">x {o.qty}</span>
              </div>
            ))}
            <div className="pt-1 mt-1 border-t border-slate-200 text-slate-500">
              库存 {record.stock} - 预留 {reserved.total} = 可用 <b className={available === 0 ? 'text-red-500' : 'text-green-600'}>{available}</b>
            </div>
          </div>
        );
        return (
          <Popover content={content} title={null} trigger="hover">
            <Tag color="cyan" className="cursor-pointer" icon={<Wrench size={10} />}>
              {reserved.total} 件 / {reserved.byOrders.length} 单
            </Tag>
          </Popover>
        );
      },
    },
    {
      title: '预估金额', dataIndex: 'estimatedTotal', key: 'estimatedTotal',
      render: (text?: string) => text ? <span className="font-mono text-slate-700">{text}</span> : '-',
    },
    {
      title: '采购订单', key: 'purchaseOrder',
      width: 220,
      render: (_: unknown, record: SparePart) => {
        if (!record.purchaseOrder) return <span className="text-slate-300 text-xs">-</span>;
        const idx = stageIndex(record.purchaseOrder.currentStage);
        const stageColor: Record<PurchaseStage, string> = {
          draft: 'default', approved: 'cyan', submitted: 'blue', confirmed: 'geekblue',
          shipping: 'orange', arrived: 'success', rejected: 'error',
        };
        const content = (
          <div className="text-xs space-y-1.5 max-w-xs">
            <div className="flex items-center gap-2">
              <FileCheck size={12} className="text-primary" />
              <span className="font-mono font-medium">{record.purchaseOrder.orderNo}</span>
            </div>
            <div className="text-slate-500">
              数量 {record.purchaseOrder.qty} × ¥{record.purchaseOrder.unitPrice.toLocaleString()} = <b className="text-primary">¥{record.purchaseOrder.totalAmount.toLocaleString()}</b>
            </div>
            <div className="text-slate-500">预计到货：{record.purchaseOrder.expectedArrival}</div>
            <div className="pt-1 border-t border-slate-200 flex items-center gap-1.5">
              <Tag color={stageColor[record.purchaseOrder.currentStage]} className="text-[10px] mr-0">
                {STAGE_ICON[record.purchaseOrder.currentStage]}
                <span className="ml-0.5">{STAGE_LABEL[record.purchaseOrder.currentStage]}</span>
              </Tag>
              <span className="text-slate-400">{idx + 1}/{STAGE_FLOW.length}</span>
            </div>
          </div>
        );
        return (
          <Popover content={content} title={null} trigger="hover">
            <Tag className="cursor-pointer font-mono" color={stageColor[record.purchaseOrder.currentStage]} icon={<FileCheck size={10} />}>
              {record.purchaseOrder.orderNo}
            </Tag>
          </Popover>
        );
      },
    },
    {
      title: '操作', key: 'action',
      render: (_: unknown, record: SparePart) => {
        if (record.purchase === 'arrived') {
          return <Button type="link" disabled>已到货入库</Button>;
        }
        if (record.purchaseOrder && record.purchaseOrder.currentStage !== 'arrived' && record.purchaseOrder.currentStage !== 'rejected') {
          return (
            <Space size="small">
              <Button type="link" size="small" icon={<History size={14} />} onClick={() => {
                setTrackingPart(record);
                setTrackingOpen(true);
              }}>
                跟踪
              </Button>
              <Button type="default" size="small" icon={<Send size={14} />} onClick={() => simulateErpNext(record.key)}>
                模拟 ERP 下一步
              </Button>
            </Space>
          );
        }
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

      {/* P3-2 采购订单全流程跟踪 */}
      <Modal
        title={
          <div className="flex items-center gap-2 text-primary">
            <Truck size={18} />
            <span>采购订单跟踪</span>
            {trackingPart?.purchaseOrder && (
              <span className="font-mono text-sm text-slate-500 ml-2">{trackingPart.purchaseOrder.orderNo}</span>
            )}
          </div>
        }
        open={trackingOpen}
        onCancel={() => setTrackingOpen(false)}
        footer={[
          <Button key="close" onClick={() => setTrackingOpen(false)}>关闭</Button>,
          trackingPart?.purchaseOrder && stageIndex(trackingPart.purchaseOrder.currentStage) < STAGE_FLOW.length - 1 ? (
            <Button key="next" type="primary" icon={<Send size={14} />} onClick={() => {
              if (trackingPart) simulateErpNext(trackingPart.key);
            }}>
              模拟 ERP 推进到下一步
            </Button>
          ) : null,
        ]}
        width={720}
      >
        {trackingPart?.purchaseOrder && (
          <div className="space-y-5 py-3">
            <Descriptions
              size="small" column={2} bordered
              items={[
                { key: 'name', label: '备件名称', children: trackingPart.partName },
                { key: 'supplier', label: '供应商', children: trackingPart.supplier },
                { key: 'qty', label: '采购数量', children: `${trackingPart.purchaseOrder.qty} 件` },
                { key: 'total', label: '采购总额', children: <span className="text-primary font-bold">¥{trackingPart.purchaseOrder.totalAmount.toLocaleString()}</span> },
                { key: 'expected', label: '预计到货', children: trackingPart.purchaseOrder.expectedArrival },
                { key: 'stage', label: '当前阶段', children: <Tag color="blue">{STAGE_LABEL[trackingPart.purchaseOrder.currentStage]}</Tag> },
              ]}
            />

            <div>
              <h4 className="text-sm font-bold text-slate-700 mb-3">流程阶段</h4>
              <Steps
                size="small"
                current={stageIndex(trackingPart.purchaseOrder.currentStage)}
                status={trackingPart.purchaseOrder.currentStage === 'rejected' ? 'error' : 'process'}
                items={STAGE_FLOW.map(s => ({
                  title: STAGE_LABEL[s],
                  icon: STAGE_ICON[s],
                }))}
              />
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-700 mb-3">事件时间轴</h4>
              {trackingPart.purchaseOrder.timeline.length === 0 ? (
                <div className="text-center text-slate-400 py-6 text-sm">暂无事件记录</div>
              ) : (
                <Timeline
                  items={[...trackingPart.purchaseOrder.timeline].reverse().map((ev, i) => ({
                    color: ev.stage === 'arrived' ? 'green' : ev.stage === 'rejected' ? 'red' : 'blue',
                    dot: STAGE_ICON[ev.stage],
                    children: (
                      <div className="text-xs">
                        <div className="font-medium text-slate-800">
                          {STAGE_LABEL[ev.stage]} {i === 0 && <Tag color="processing" className="ml-1 text-[10px]">最新</Tag>}
                        </div>
                        {ev.note && <div className="text-slate-600 mt-0.5">{ev.note}</div>}
                        <div className="text-slate-400 mt-1">{ev.time} · {ev.operator ?? '-'}</div>
                      </div>
                    ),
                  }))}
                />
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SparePartsPrediction;
