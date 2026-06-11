/**
 * Step 2.1: 备件采购 (purchaseOrder) - 纯函数操作
 *
 * 3 个动作: setStatus / upsert / advanceStage
 * 状态机: draft → submitted → approved → ordered → shipping → arrived
 *                                              ↘ rejected
 */
import type { SparePart, PurchaseStatus } from '../types';

type PurchaseOrder = NonNullable<SparePart['purchaseOrder']>;
export type PurchaseStage = PurchaseOrder['currentStage'];

const nowMinuteIso = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

/** 直接设置表格列的 purchase 字段 (UI 展示用) */
export function setStatus(parts: SparePart[], key: string, status: PurchaseStatus): SparePart[] {
  return parts.map((p) => (p.key === key ? { ...p, purchase: status } : p));
}

/** 字段级 merge, 自动补全 orderNo/qty/unitPrice/totalAmount */
export function upsert(
  parts: SparePart[],
  partKey: string,
  patch: Partial<PurchaseOrder>,
): SparePart[] {
  return parts.map((p) => {
    if (p.key !== partKey) return p;
    const merged: PurchaseOrder = {
      orderNo: p.purchaseOrder?.orderNo ?? `PO-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      qty: p.purchaseOrder?.qty ?? p.suggestedQty ?? 10,
      unitPrice: p.purchaseOrder?.unitPrice ?? (Number(String(p.price).replace(/[^\d.]/g, '')) || 0),
      totalAmount: p.purchaseOrder?.totalAmount ?? 0,
      expectedArrival: p.purchaseOrder?.expectedArrival ?? '',
      currentStage: p.purchaseOrder?.currentStage ?? 'draft',
      timeline: p.purchaseOrder?.timeline ?? [],
      ...patch,
    };
    merged.totalAmount = merged.totalAmount || merged.qty * merged.unitPrice;
    return { ...p, purchaseOrder: merged };
  });
}

/**
 * 推进采购阶段, 同步记录 timeline
 * 同步 PurchaseStatus (供表格展示): arrived → 'arrived', rejected → undefined, 其它 → 'ordered'
 */
export function advanceStage(
  parts: SparePart[],
  partKey: string,
  stage: PurchaseStage,
  note?: string,
  operator: string = '当前用户',
): SparePart[] {
  return parts.map((p) => {
    if (p.key !== partKey || !p.purchaseOrder) return p;
    const updated: PurchaseOrder = {
      ...p.purchaseOrder,
      currentStage: stage,
      timeline: [
        ...p.purchaseOrder.timeline,
        { time: nowMinuteIso(), stage, operator, note },
      ],
    };
    const purchase: PurchaseStatus | undefined =
      stage === 'arrived' ? 'arrived' :
      stage === 'rejected' ? undefined :
      'ordered';
    return { ...p, purchaseOrder: updated, purchase: purchase as PurchaseStatus };
  });
}
