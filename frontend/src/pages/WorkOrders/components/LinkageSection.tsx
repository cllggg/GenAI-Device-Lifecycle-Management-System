import React, { useState, useMemo } from 'react';
import { Card, Tag, Button, Modal, InputNumber } from 'antd';
import {
  Link2, Flame, BookOpen, MessageCircle, Unlink,
  Package, Plus, XCircle,
} from 'lucide-react';
import type {
  WorkOrder, Device, AlertItem, SparePart, KbDocument, QAEntry,
} from '../../../types';
import { recommendKb, recommendParts, partReservedQty } from '../../../utils/linkage';

export interface LinkageSectionProps {
  order: WorkOrder;
  device: Device | null;
  alerts: AlertItem[];
  parts: SparePart[];
  documents: KbDocument[];
  qa: QAEntry[];
  allWorkOrders: WorkOrder[];
  onLinkKb: (kbKey: string) => void;
  onUnlinkKb: (kbKey: string) => void;
  onReservePart: (partKey: string, qty: number) => void;
  onUnreservePart: (partKey: string) => void;
}

interface KbPreview {
  kind: 'qa' | 'doc';
  key: string;
  title: string;
  content: string;
}

/**
 * 工单详情内的"全链路联动"区域:
 *  - 关联告警
 *  - 已关联 / AI 推荐知识库 (Q&A + 文档)
 *  - 备件预留 (含 AI 推荐与可用库存校验)
 *  - 知识库条目预览 Modal
 */
export const LinkageSection: React.FC<LinkageSectionProps> = ({
  order, device, alerts, parts, documents, qa, allWorkOrders,
  onLinkKb, onUnlinkKb, onReservePart, onUnreservePart,
}) => {
  const [reservePickerOpen, setReservePickerOpen] = useState(false);
  const [pickedQty, setPickedQty] = useState<Record<string, number>>({});
  const [kbPreview, setKbPreview] = useState<KbPreview | null>(null);

  // 1) 关联的告警
  const relatedAlert = useMemo(
    () => order.relatedAlertKey ? alerts.find(a => a.key === order.relatedAlertKey) ?? null : null,
    [order.relatedAlertKey, alerts],
  );

  // 2) 推荐知识库
  const recKb = useMemo(
    () => recommendKb(device, relatedAlert, qa, documents, 4),
    [device, relatedAlert, qa, documents],
  );

  // 3) 推荐备件
  const recParts = useMemo(
    () => recommendParts(device, parts, 5),
    [device, parts],
  );

  // 4) 已关联的 KB
  const linkedKbSet = useMemo(
    () => new Set(order.relatedKbEntries || []),
    [order.relatedKbEntries],
  );
  const linkedKbItems = useMemo(() => {
    const items: KbPreview[] = [];
    for (const k of linkedKbSet) {
      if (k.startsWith('QA-')) {
        const q = qa.find(x => x.key === k);
        if (q) items.push({ kind: 'qa', key: k, title: q.question, content: q.answer });
      } else {
        const d = documents.find(x => x.key === k);
        if (d) items.push({ kind: 'doc', key: k, title: d.name, content: `${d.type} 文档` });
      }
    }
    return items;
  }, [qa, documents, linkedKbSet]);

  // 5) 已预留备件
  const reservedParts = order.reservedParts || [];

  return (
    <div className="space-y-3">
      <div className="text-sm font-bold text-slate-700 flex items-center gap-1">
        <Link2 size={14} /> 全链路联动
      </div>

      {/* A. 关联告警 */}
      <Card size="small" className="border-orange-200 bg-orange-50/30">
        <div className="text-xs font-medium text-orange-600 mb-2 flex items-center gap-1">
          <Flame size={12} /> 触发告警
        </div>
        {relatedAlert ? (
          <div className="flex items-start gap-2 p-2 bg-white rounded border border-orange-100">
            <Tag color={relatedAlert.level === 'critical' ? 'red' : 'orange'} className="mr-0">
              {relatedAlert.level === 'critical' ? '严重' : '警告'}
            </Tag>
            <div className="flex-1 text-sm">
              <div className="text-slate-800">{relatedAlert.message}</div>
              <div className="text-xs text-slate-400 mt-1 font-mono">
                {relatedAlert.key} · {relatedAlert.device} · {relatedAlert.time}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-400 p-2 bg-white rounded">该工单并非由告警触发</div>
        )}
      </Card>

      {/* B. 关联知识库 (已关联 + 推荐) */}
      <Card size="small" className="border-blue-200 bg-blue-50/30">
        <div className="text-xs font-medium text-blue-600 mb-2 flex items-center gap-1">
          <BookOpen size={12} /> 关联知识库 ({linkedKbItems.length})
        </div>

        {linkedKbItems.length > 0 ? (
          <div className="space-y-2 mb-2">
            {linkedKbItems.map(item => (
              <div key={item.key} className="flex items-center gap-2 p-2 bg-white rounded border border-blue-100">
                <Tag color={item.kind === 'qa' ? 'purple' : 'blue'} className="mr-0">
                  {item.kind === 'qa' ? <MessageCircle size={10} className="inline mr-0.5" /> : <BookOpen size={10} className="inline mr-0.5" />}
                  {item.kind === 'qa' ? 'Q&A' : '文档'}
                </Tag>
                <div className="flex-1 text-sm truncate cursor-pointer hover:text-primary" onClick={() => setKbPreview(item)}>
                  {item.title}
                </div>
                <Button type="text" size="small" danger icon={<Unlink size={12} />} onClick={() => onUnlinkKb(item.key)} />
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-slate-400 p-2 bg-white rounded mb-2">尚未关联任何知识条目</div>
        )}

        {/* 推荐区 */}
        {(recKb.qaEntries.length > 0 || recKb.documents.length > 0) && (
          <div className="mt-2">
            <div className="text-xs text-slate-500 mb-1">AI 推荐 (基于设备/告警相似度):</div>
            <div className="space-y-1">
              {recKb.qaEntries.map(({ entry, score }) => {
                const linked = linkedKbSet.has(entry.key);
                return (
                  <div key={entry.key} className={`flex items-center gap-2 p-2 rounded border text-xs ${linked ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                    <Tag color="purple" className="mr-0 text-[10px]">Q&A</Tag>
                    <div className="flex-1 truncate">{entry.question}</div>
                    <span className="text-slate-400 font-mono text-[10px]">★ {(score * 100).toFixed(0)}</span>
                    {linked ? (
                      <Tag color="success" className="text-[10px]">已关联</Tag>
                    ) : (
                      <Button size="small" type="link" onClick={() => onLinkKb(entry.key)}>关联</Button>
                    )}
                  </div>
                );
              })}
              {recKb.documents.map(({ doc, score }) => {
                const linked = linkedKbSet.has(doc.key);
                return (
                  <div key={doc.key} className={`flex items-center gap-2 p-2 rounded border text-xs ${linked ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                    <Tag color="blue" className="mr-0 text-[10px]">文档</Tag>
                    <div className="flex-1 truncate">{doc.name}</div>
                    <span className="text-slate-400 font-mono text-[10px]">★ {(score * 100).toFixed(0)}</span>
                    {linked ? (
                      <Tag color="success" className="text-[10px]">已关联</Tag>
                    ) : (
                      <Button size="small" type="link" onClick={() => onLinkKb(doc.key)}>关联</Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* C. 备件预留 */}
      <Card size="small" className="border-cyan-200 bg-cyan-50/30">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-medium text-cyan-600 flex items-center gap-1">
            <Package size={12} /> 备件预留 ({reservedParts.length})
          </div>
          <Button size="small" type="link" icon={<Plus size={12} />} onClick={() => setReservePickerOpen(!reservePickerOpen)}>
            {reservePickerOpen ? '收起' : '添加预留'}
          </Button>
        </div>

        {reservedParts.length > 0 ? (
          <div className="space-y-1 mb-2">
            {reservedParts.map(rp => {
              const stock = parts.find(p => p.key === rp.partKey)?.stock ?? 0;
              return (
                <div key={rp.partKey} className="flex items-center gap-2 p-2 bg-white rounded border border-cyan-100 text-sm">
                  <Package size={12} className="text-cyan-500" />
                  <span className="flex-1">{rp.partName}</span>
                  <span className="text-slate-500">x {rp.qty}</span>
                  {rp.unitPrice !== undefined && <span className="text-slate-700 font-mono text-xs">¥{rp.unitPrice * rp.qty}</span>}
                  <Tag color={rp.qty > stock ? 'red' : 'green'} className="text-[10px]">
                    库存 {stock}
                  </Tag>
                  <Button type="text" size="small" danger icon={<XCircle size={12} />} onClick={() => onUnreservePart(rp.partKey)} />
                </div>
              );
            })}
            <div className="text-right text-xs text-slate-500">
              预估成本: ¥{reservedParts.reduce((s, r) => s + (r.unitPrice || 0) * r.qty, 0)}
            </div>
          </div>
        ) : (
          <div className="text-xs text-slate-400 p-2 bg-white rounded mb-2">尚未预留任何备件</div>
        )}

        {reservePickerOpen && (
          <div className="space-y-1">
            <div className="text-xs text-slate-500 mb-1">AI 推荐备件:</div>
            {recParts.length === 0 ? (
              <div className="text-xs text-slate-400 p-2 bg-white rounded">暂无可推荐备件</div>
            ) : (
              recParts.map(p => {
                const reserved = partReservedQty(p.key, allWorkOrders);
                const available = Math.max(0, p.stock - reserved.total);
                const qty = pickedQty[p.key] ?? 1;
                return (
                  <div key={p.key} className="flex items-center gap-2 p-2 bg-white rounded border border-cyan-100 text-xs">
                    <div className="flex-1">
                      <div>{p.partName}</div>
                      <div className="text-slate-400 text-[10px]">库存 {p.stock} · 已预留 {reserved.total} · 可用 {available}</div>
                    </div>
                    <InputNumber
                      size="small"
                      min={1}
                      max={Math.max(1, available)}
                      value={qty}
                      onChange={(v) => setPickedQty({ ...pickedQty, [p.key]: Number(v) || 1 })}
                      style={{ width: 60 }}
                    />
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      disabled={available === 0}
                      onClick={() => {
                        onReservePart(p.key, qty);
                        setPickedQty({ ...pickedQty, [p.key]: 1 });
                      }}
                    >
                      预留
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        )}
      </Card>

      {/* KB 预览 Modal */}
      <Modal
        open={!!kbPreview}
        title={kbPreview ? `${kbPreview.kind === 'qa' ? 'Q&A' : '文档'} 预览` : ''}
        onCancel={() => setKbPreview(null)}
        footer={null}
        width={600}
      >
        {kbPreview && (
          <div>
            <h3 className="text-lg font-bold mb-2">{kbPreview.title}</h3>
            <div className="p-3 bg-slate-50 rounded text-sm whitespace-pre-wrap max-h-80 overflow-auto">
              {kbPreview.content}
            </div>
            <div className="text-right mt-3">
              <Button onClick={() => setKbPreview(null)}>关闭</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
