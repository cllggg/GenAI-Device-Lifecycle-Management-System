/**
 * 运行时 schema 校验 (P1-4)
 *
 * 目的:
 *   - 后端字段类型/枚举变化时, 前端第一时间发现, 而不是线上 crash
 *   - 校验失败转 ApiError(kind='parse'), 走统一的错误处理
 *
 * 设计:
 *   - 每个 ApiResponse 都支持 `validate?: (data) => boolean`
 *   - 校验函数基于 zod, 由 http.ts 在解出 envelope.data 后调用
 *   - 校验失败: 抛 ApiError(kind='parse', code=422, requestId=...), 上层 toast 会显示
 *
 * 性能:
 *   - 只对"对外契约"的关键响应做校验 (分页/单实体)
 *   - 校验一次成本 < 1ms, 不会影响主链路性能
 */
import { z } from 'zod';
import { ApiError } from './errors';

// ============ Primitives ============
const alertLevelSchema = z.enum(['info', 'warning', 'critical']);
const deviceStatusSchema = z.enum(['running', 'stopped', 'warning', 'maintenance', 'fault']);
const workOrderStatusSchema = z.enum(['pending', 'assigned', 'in_progress', 'verified', 'closed', 'cancelled']);
const partStatusSchema = z.enum(['normal', 'warning', 'critical']);

// ============ Entities ============
export const DeviceSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  model: z.string().optional(),
  workshop: z.string().optional(),
  line: z.string().optional(),
  category: z.string().optional(),
  status: deviceStatusSchema.optional(),
  healthScore: z.number().optional(),
  healthTrend: z.enum(['up', 'down', 'stable']).optional(),
}).passthrough();

export const WorkOrderSchema = z.object({
  id: z.string(),
  title: z.string().optional(),
  type: z.string().optional(),
  status: workOrderStatusSchema.optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  createdTime: z.string().optional(),
}).passthrough();

export const AlertItemSchema = z.object({
  key: z.string().optional(),
  level: alertLevelSchema.optional(),
  device: z.string().optional(),
  message: z.string().optional(),
  ts: z.union([z.number(), z.string()]).optional(),
}).passthrough();

export const SparePartSchema = z.object({
  key: z.string(),
  partName: z.string().optional(),
  device: z.string().optional(),
  stock: z.number(),
  status: partStatusSchema.optional(),
}).passthrough();

export const KbDocumentSchema = z.object({
  key: z.string(),
  name: z.string().optional(),
  type: z.string().optional(),
}).passthrough();

export const QAEntrySchema = z.object({
  key: z.string(),
  question: z.string().optional(),
  answer: z.string().optional(),
  status: z.string().optional(),
}).passthrough();

// ============ Page<T> ============
export function pageSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    items: z.array(item),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
  });
}

export const PageDeviceSchema = pageSchema(DeviceSchema);
export const PageWorkOrderSchema = pageSchema(WorkOrderSchema);
export const PageAlertSchema = pageSchema(AlertItemSchema);
export const PageSparePartSchema = pageSchema(SparePartSchema);
export const PageKbDocumentSchema = pageSchema(KbDocumentSchema);
export const PageQASchema = pageSchema(QAEntrySchema);

// ============ 校验入口 ============

/** 把 zod 的 ZodError 收敛成 ApiError, 附 requestId 便于排障 */
export function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown, requestId?: string): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 5).map((i) => `${i.path.join('.') || '<root>'}: ${i.message}`).join('; ');
    throw new ApiError({
      kind: 'parse',
      status: 200,
      code: 422,
      message: `响应字段校验失败: ${issues}`,
      requestId,
      body: data,
    });
  }
  return result.data;
}

/** 一次性批量校验入口, 供 service 模块按需挂载 */
export const validators = {
  pageDevices: (data: unknown, requestId?: string) => parseOrThrow(PageDeviceSchema, data, requestId),
  pageWorkOrders: (data: unknown, requestId?: string) => parseOrThrow(PageWorkOrderSchema, data, requestId),
  pageAlerts: (data: unknown, requestId?: string) => parseOrThrow(PageAlertSchema, data, requestId),
  pageSpareParts: (data: unknown, requestId?: string) => parseOrThrow(PageSparePartSchema, data, requestId),
  pageKbDocs: (data: unknown, requestId?: string) => parseOrThrow(PageKbDocumentSchema, data, requestId),
  pageQA: (data: unknown, requestId?: string) => parseOrThrow(PageQASchema, data, requestId),
  device: (data: unknown, requestId?: string) => parseOrThrow(DeviceSchema, data, requestId),
  workOrder: (data: unknown, requestId?: string) => parseOrThrow(WorkOrderSchema, data, requestId),
};
