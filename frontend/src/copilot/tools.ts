/**
 * Copilot 工具调用链 (Function Calling 模拟)
 * 与设计文档 §4.2 工具调用 (Tool Use) 对齐
 *
 * 工具用于让 LLM "读取" 实时数据,而非依赖训练数据。Demo 阶段
 * 全部用前端 Mock 数据实现,但保留 Tool 接口签名,便于未来对接真实后端。
 */
import type { Device, AlertItem, WorkOrder, SparePart } from '../types';

export type ToolName =
  | 'query_devices'         // 查询设备列表
  | 'query_device_detail'   // 查询设备详情
  | 'query_alerts'          // 查询告警
  | 'query_workorders'      // 查询工单
  | 'query_spareparts'      // 查询备件
  | 'create_workorder'      // 创建工单
  | 'search_knowledge'      // 知识库检索
  | 'query_oee'             // 查询 OEE
  | 'generate_health_report'// 生成设备体检报告
  | 'submit_feedback';      // 提交用户反馈

export interface ToolCall {
  name: ToolName;
  args: Record<string, unknown>;
}

export interface ToolResult {
  name: ToolName;
  /** 执行是否成功 */
  ok: boolean;
  /** 摘要信息 (用于展示在工具调用链 UI) */
  summary: string;
  /** 返回的数据 (供后续生成自然语言使用) */
  data?: unknown;
}

export interface ToolContext {
  devices: Device[];
  alerts: AlertItem[];
  workOrders: WorkOrder[];
  parts: SparePart[];
}

/** 工具描述 (类似 OpenAI function schema) */
export const TOOL_SCHEMAS: Record<ToolName, { description: string; example: string }> = {
  query_devices: {
    description: '查询车间设备列表或过滤设备 (按状态/产线/健康分)',
    example: 'query_devices({ status: "warning" })',
  },
  query_device_detail: {
    description: '查询指定设备的实时数据、参数与告警',
    example: 'query_device_detail({ deviceId: "CNC-001" })',
  },
  query_alerts: {
    description: '查询当前活跃告警,支持按级别/设备过滤',
    example: 'query_alerts({ level: "critical" })',
  },
  query_workorders: {
    description: '查询工单,支持按状态/优先级过滤',
    example: 'query_workorders({ status: "pending" })',
  },
  query_spareparts: {
    description: '查询备件库存,支持按库存阈值/设备关联过滤',
    example: 'query_spareparts({ lowStock: true })',
  },
  create_workorder: {
    description: '根据设备告警或 AI 建议自动创建工单',
    example: 'create_workorder({ deviceId: "CNC-001", priority: "high", reason: "主轴振动超标" })',
  },
  search_knowledge: {
    description: '在维护手册/案例库/SOP 中检索相关知识',
    example: 'search_knowledge({ query: "主轴轴承更换" })',
  },
  query_oee: {
    description: '查询 OEE (综合设备效率) 及三因素 (可用率/性能/质量) 分解',
    example: 'query_oee({ line: "线体1" })',
  },
  generate_health_report: {
    description: '为指定设备生成 AI 深度体检报告,含 24h 趋势与溯源',
    example: 'generate_health_report({ deviceId: "CNC-001" })',
  },
  submit_feedback: {
    description: '提交用户对 AI 回答的反馈 (👍/👎 + 原因),用于模型微调',
    example: 'submit_feedback({ rating: "up", answerId: "abc", reason: "准确" })',
  },
};

// ============ 工具实现 ============
// 类型契约: 每个工具的 args 在内部用强类型, 但容器签名对外保持 Record<string, unknown> 兼容.
// 我们用 makeTool<TArgs> 在 boundary 做一次类型适配, 避免内部函数重复 cast.
type ToolFn<TArgs> = (args: TArgs, ctx: ToolContext) => ToolResult;
const makeTool = <TArgs extends Record<string, unknown>>(
  fn: ToolFn<TArgs>,
): (args: Record<string, unknown>, ctx: ToolContext) => ToolResult =>
  // boundary: dispatcher 负责校验 args, 这里按接口 cast
  fn as unknown as (args: Record<string, unknown>, ctx: ToolContext) => ToolResult;

export const toolImplementations = {
  query_devices: makeTool<{ status?: string; line?: string; minScore?: number; maxScore?: number }>((args, ctx) => {
    let list = ctx.devices;
    if (args.status) list = list.filter(d => d.status === args.status);
    if (args.line) list = list.filter(d => d.line === args.line);
    if (typeof args.minScore === 'number') list = list.filter(d => d.healthScore >= (args.minScore as number));
    if (typeof args.maxScore === 'number') list = list.filter(d => d.healthScore <= (args.maxScore as number));
    return {
      name: 'query_devices',
      ok: true,
      summary: `查询到 ${list.length} 台设备${args.status ? ` (状态=${args.status})` : ''}`,
      data: list,
    };
  }),

  query_device_detail: makeTool<{ deviceId: string }>(({ deviceId }, ctx) => {
    const device = ctx.devices.find(d => d.id === deviceId || d.name === deviceId);
    if (!device) {
      return { name: 'query_device_detail', ok: false, summary: `未找到设备 ${deviceId}` };
    }
    const deviceAlerts = ctx.alerts.filter(a => a.device === device.id);
    const deviceWOs = ctx.workOrders.filter(w => w.device === device.id);
    return {
      name: 'query_device_detail',
      ok: true,
      summary: `${device.id} 健康分 ${device.healthScore}, ${deviceAlerts.length} 条告警, ${deviceWOs.length} 张工单`,
      data: { device, alerts: deviceAlerts, workOrders: deviceWOs },
    };
  }),

  query_alerts: makeTool<{ level?: string; device?: string; limit?: number }>(({ level, device, limit = 5 }, ctx) => {
    let list = ctx.alerts;
    if (level) list = list.filter(a => a.level === level);
    if (device) list = list.filter(a => a.device === device);
    list = list.slice(0, limit);
    return {
      name: 'query_alerts',
      ok: true,
      summary: `检索到 ${list.length} 条告警${level ? ` (级别=${level})` : ''}`,
      data: list,
    };
  }),

  query_workorders: makeTool<{ status?: string; priority?: string; limit?: number }>(({ status, priority, limit = 5 }, ctx) => {
    let list = ctx.workOrders;
    if (status) list = list.filter(w => w.status === status);
    if (priority) list = list.filter(w => w.priority === priority);
    list = list.slice(0, limit);
    return {
      name: 'query_workorders',
      ok: true,
      summary: `检索到 ${list.length} 张工单${status ? ` (状态=${status})` : ''}`,
      data: list,
    };
  }),

  query_spareparts: makeTool<{ lowStock?: boolean; device?: string; limit?: number }>(({ lowStock, device, limit = 10 }, ctx) => {
    let list = ctx.parts;
    if (lowStock) list = list.filter(p => p.stock < 5);
    if (device) list = list.filter(p => p.device === device);
    list = list.slice(0, limit);
    return {
      name: 'query_spareparts',
      ok: true,
      summary: `检索到 ${list.length} 项备件${lowStock ? ' (低库存)' : ''}`,
      data: list,
    };
  }),

  create_workorder: makeTool<{ deviceId: string; priority?: string; reason: string }>(({ deviceId, priority = 'medium', reason }, ctx) => {
    const device = ctx.devices.find(d => d.id === deviceId);
    if (!device) {
      return { name: 'create_workorder', ok: false, summary: `未找到设备 ${deviceId},无法创建工单` };
    }
    // Demo 阶段只生成草稿,不实际派发
    const draft = {
      id: `WO-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      device: deviceId,
      title: reason || `${deviceId} 异常处置`,
      priority,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    return {
      name: 'create_workorder',
      ok: true,
      summary: `已生成工单草稿 ${draft.id} (${deviceId} ${priority === 'high' ? '高' : '中'}优先级)`,
      data: draft,
    };
  }),

  search_knowledge: makeTool<{ query: string; category?: string; limit?: number }>(({ query, category, limit = 3 }, _ctx) => {
    // 知识库检索的具体实现在 engine.ts 的 recallKnowledge 中
    return {
      name: 'search_knowledge',
      ok: true,
      summary: `已检索"${query}"相关知识`,
      data: { query, category, limit },
    };
  }),

  query_oee: makeTool<{ line?: string; period?: '今日' | '本周' | '本月' }>(({ line, period = '本周' }, ctx) => {
    const devices = line ? ctx.devices.filter(d => d.line === line) : ctx.devices;
    if (devices.length === 0) {
      return { name: 'query_oee', ok: false, summary: line ? `产线 ${line} 无设备` : '车间无设备' };
    }
    const a = +(devices.reduce((s, d) => s + Math.max(0, d.healthScore - 5), 0) / devices.length).toFixed(1);
    const p = +(devices.reduce((s, d) => s + Math.max(0, 100 - (d.realtime?.vibration ?? 2) * 6), 0) / devices.length).toFixed(1);
    const q = +(devices.reduce((s, d) => s + Math.max(0, 100 - Math.abs((d.realtime?.temperature ?? 50) - 55) * 0.5), 0) / devices.length).toFixed(1);
    const oee = +(a * p * q / 10000).toFixed(1);
    return {
      name: 'query_oee',
      ok: true,
      summary: `${line || '全车间'} OEE ${oee}% (A=${a}% P=${p}% Q=${q}%), ${devices.length} 台设备`,
      data: { oee, availability: a, performance: p, quality: q, period, count: devices.length },
    };
  }),

  generate_health_report: makeTool<{ deviceId: string }>(({ deviceId }, ctx) => {
    const device = ctx.devices.find(d => d.id === deviceId || d.name === deviceId);
    if (!device) {
      return { name: 'generate_health_report', ok: false, summary: `未找到设备 ${deviceId}` };
    }
    return {
      name: 'generate_health_report',
      ok: true,
      summary: `${device.id} 体检报告已生成,健康分 ${device.healthScore} (24h 数据 + AI 归因)`,
      data: {
        device,
        reportUrl: `/health-overview?device=${device.id}`,
        figures: ['振动趋势', '温度趋势', '负载趋势', '电流趋势'],
        generatedAt: new Date().toISOString(),
      },
    };
  }),

  submit_feedback: makeTool<{ rating: 'up' | 'down'; answerId: string; reason?: string }>(({ rating, answerId, reason }, _ctx) => {
    // Demo: 仅记录日志 + 状态,可替换为实际 POST /feedback

    console.log('[feedback]', { rating, answerId, reason, ts: new Date().toISOString() });
    return {
      name: 'submit_feedback',
      ok: true,
      summary: rating === 'up' ? '已记录 👍 反馈,模型训练将受益' : `已记录 👎 反馈${reason ? `: ${reason}` : ''}`,
      data: { rating, answerId, reason, accepted: true },
    };
  }),
};
