/**
 * 时间格式化工具 (Step 2.2)
 *
 * 统一项目内时间字符串生成, 避免散落的 toISOString().slice().replace() 拼接.
 *
 * 设计:
 *   - nowISO()          → "2026-06-11T14:23:45.123Z"
 *   - nowMinute()       → "2026-06-11 14:23" (项目内最常见, 用于 createdTime / activity.time)
 *   - nowDate()         → "2026-06-11" (用于 reviewedAt / updatedAt 短日期)
 *   - ymdCompact(d?)    → "20260611" (用于业务单据 ID 段)
 *   - toMinute(iso/d)   → "2026-06-11 14:23" (任意时间 → minute 字符串)
 *   - toDate(iso/d)     → "2026-06-11"
 *   - secondsToClock(s) → "2h 35m" / "12s" / "1d 3h" (人类可读时长)
 */

function toDateOrString(input: Date | string | number): Date {
  if (input instanceof Date) return input;
  return new Date(input);
}

function pad(n: number, w = 2): string {
  return String(n).padStart(w, '0');
}

function partsOf(d: Date) {
  return {
    y: d.getFullYear(),
    mo: pad(d.getMonth() + 1),
    d: pad(d.getDate()),
    h: pad(d.getHours()),
    mi: pad(d.getMinutes()),
    s: pad(d.getSeconds()),
  };
}

/** ISO 完整字符串, e.g. "2026-06-11T14:23:45.123Z" */
export function nowISO(): string {
  return new Date().toISOString();
}

/** "YYYY-MM-DD HH:MM" 分钟级, 项目里最常见 */
export function nowMinute(): string {
  return toMinute(new Date());
}

/** "YYYY-MM-DD" 日期级 */
export function nowDate(): string {
  return toDate(new Date());
}

/** "YYYYMMDD" 紧凑型, 给业务单据 ID 用 */
export function ymdCompact(input: Date | string | number = new Date()): string {
  const d = toDateOrString(input);
  const p = partsOf(d);
  return `${p.y}${p.mo}${p.d}`;
}

/** 任意时间 → "YYYY-MM-DD HH:MM" */
export function toMinute(input: Date | string | number): string {
  const d = toDateOrString(input);
  const p = partsOf(d);
  return `${p.y}-${p.mo}-${p.d} ${p.h}:${p.mi}`;
}

/** 任意时间 → "YYYY-MM-DD" */
export function toDate(input: Date | string | number): string {
  const d = toDateOrString(input);
  const p = partsOf(d);
  return `${p.y}-${p.mo}-${p.d}`;
}

/** 秒数 → "1d 3h" / "1h 02m" / "02m 05s" / "45s" 人类可读 */
export function secondsToClock(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec < 0) return '0s';
  const s = Math.floor(totalSec);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${pad(mins)}m`;
  if (mins > 0) return `${pad(mins)}m ${pad(secs)}s`;
  return `${secs}s`;
}
