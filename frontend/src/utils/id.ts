/**
 * ID 生成工具 (Step 2.2)
 *
 * 统一项目内 ID 生成策略, 避免散落的 Math.random() / Date.now() 拼接.
 *
 * 设计:
 *   - genId(prefix) → "prefix-9f3k-x7g2" (时间戳 36 进制 + 4 位随机)
 *     用于前端临时 ID (UI 节点, 事件, 模拟数据)
 *   - businessId(prefix, seq) → "WO-20260611-01" (业务日期 + 序号)
 *     用于业务单据 (工单, 采购单, 申请单)
 *   - uuidLite() → 8 位短随机 (避免使用完整 uuid 库, 减小打包)
 */
const RAND = Math.random;

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0');
}

function rand4(): string {
  return RAND().toString(36).slice(2, 6).padEnd(4, '0');
}

/**
 * 通用 ID, 时间戳 + 随机后缀, 同一毫秒内多次调用不冲突
 * @example genId('evt') → 'evt-lp9k-x7g2'
 */
export function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${rand4()}`;
}

/**
 * 业务单据 ID, 适合需要人眼识别日期的场景
 * @example businessId('WO', 1) → 'WO-20260611-01'
 */
export function businessId(prefix: string, seq: number, date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  return `${prefix}-${y}${m}${d}-${pad(seq, 2)}`;
}

/**
 * 8 位短随机 ID, 适合 KnowledgeGraph 这种图节点
 */
export function uuidLite(): string {
  return RAND().toString(36).slice(2, 10).padEnd(8, '0');
}
