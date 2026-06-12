/**
 * 报警 → 工单 → 知识库 → 备件 全链路联动 工具模块
 * --------------------------------------------------------------
 * 职责：
 *  1) 基于设备 / 告警信息推荐相关知识库条目
 *  2) 基于设备推荐相关备件
 *  3) 关联查找告警 / 工单 / 知识库 / 备件之间的映射
 *
 * 实现：基于关键词匹配 + 设备归属字段，
 *      在没有真实大模型的前提下，模拟 RAG 的"相似度排序"。
 */

import type { AlertItem, WorkOrder, SparePart, KbDocument, QAEntry, Device } from '../types';

/** 把字符串切词（小写、去除非字母数字） */
function tokenize(s: string): string[] {
  if (!s) return [];
  return s
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** 简单的 TF 相似度 */
function score(text: string, tokens: string[]): number {
  if (!text) return 0;
  const lc = text.toLowerCase();
  let s = 0;
  for (const t of tokens) {
    if (lc.includes(t)) s += 1;
  }
  return s;
}

/**
 * 基于告警/设备信息推荐知识库条目（QA + Document）
 * - 关键词：告警 message + device 型号/类别
 * - 排序：置信度 * 关键词得分
 */
export function recommendKb(
  device: Device | null,
  alert: AlertItem | null,
  qa: QAEntry[],
  docs: KbDocument[],
  limit = 5,
): {
  qaEntries: { entry: QAEntry; score: number }[];
  documents: { doc: KbDocument; score: number }[];
} {
  const tokens = new Set<string>();
  if (device) {
    tokenize(device.id).forEach(t => tokens.add(t));
    tokenize(device.name).forEach(t => tokens.add(t));
    tokenize(device.model).forEach(t => tokens.add(t));
    tokenize(device.category).forEach(t => tokens.add(t));
    tokenize(device.workshop).forEach(t => tokens.add(t));
  }
  if (alert) {
    tokenize(alert.message).forEach(t => tokens.add(t));
  }
  const tokenList = Array.from(tokens);

  const qaScored = qa
    .filter(q => q.status === 'verified') // 只采纳已审核的 QA
    .map(q => {
      const s =
        score(q.question, tokenList) * 2 +
        score(q.answer, tokenList) +
        score(q.category, tokenList);
      return { entry: q, score: s * q.confidence };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const docScored = docs
    .map(d => {
      const s =
        score(d.name, tokenList) * 2 +
        score(d.type, tokenList) +
        score((d as unknown as { category?: string }).category || '', tokenList);
      return { doc: d, score: s };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return { qaEntries: qaScored, documents: docScored };
}

/** 基于设备推荐相关备件 */
export function recommendParts(device: Device | null, parts: SparePart[], limit = 5): SparePart[] {
  if (!device) return parts.slice(0, limit);
  // 1) 优先选直接关联该设备的备件
  const direct = parts.filter(p => p.device === device.id);
  if (direct.length > 0) return direct.slice(0, limit);
  // 2) 备选：选告警级别高 + 库存低的备件
  return parts
    .filter(p => p.status === 'critical' || p.status === 'warning')
    .sort((a, b) => {
      const sa = a.status === 'critical' ? 0 : 1;
      const sb = b.status === 'critical' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return a.stock - b.stock;
    })
    .slice(0, limit);
}

/** 计算备件总预留数量（来自所有未关闭/未取消的工单） */
export function partReservedQty(partKey: string, workOrders: WorkOrder[]): {
  total: number;
  byOrders: { workOrderId: string; qty: number; status: string }[];
} {
  const byOrders: { workOrderId: string; qty: number; status: string }[] = [];
  let total = 0;
  for (const w of workOrders) {
    if (w.status === 'closed' || w.status === 'cancelled') continue;
    for (const r of w.reservedParts || []) {
      if (r.partKey === partKey) {
        total += r.qty;
        byOrders.push({ workOrderId: w.id, qty: r.qty, status: w.status });
      }
    }
  }
  return { total, byOrders };
}

/** 找出使用某个知识条目的工单 */
export function workOrdersUsingKb(kbKey: string, workOrders: WorkOrder[]): WorkOrder[] {
  return workOrders.filter(w => w.relatedKbEntries?.includes(kbKey));
}
