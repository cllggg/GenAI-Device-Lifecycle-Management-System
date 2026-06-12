/**
 * Copilot 推理引擎 (RAG + Tool Use)
 * 与设计文档 §4.2 RAG 检索增强 / §4.3 工具调用 对齐
 *
 * 流程:
 *   用户 query
 *     ↓ intent
 *   ① 工具调用 (可选, 1~3 个)
 *     ↓
 *   ② 知识库检索 (topK)
 *     ↓
 *   ③ 拼装 prompt → 模拟 LLM 输出
 *
 * 真实场景下 ③ 会请求后端 LLM; Demo 阶段由前端模板生成。
 */
import {
  KNOWLEDGE_BASE,
  type KnowledgeChunk,
  type KnowledgeCategory,
} from './knowledge';
import {
  type ToolContext,
  type ToolCall,
  type ToolResult,
  toolImplementations,
} from './tools';
import type { Citation, ChatTurn } from './types';
import type { Device, AlertItem, WorkOrder, SparePart } from '../types';

/** 从 ToolResult.data 安全取出数组 (ToolResult.data 是 unknown, 调用方按业务类型断言) */
function dataAs<T>(res: ToolResult | undefined): T[] {
  return (res?.data as T[] | undefined) ?? [];
}

// ===== 意图识别 (简单的规则分类器, 真实场景会换成 LLM intent classifier) =====
export type Intent =
  | 'overall_health'
  | 'alert_inquiry'
  | 'workorder_inquiry'
  | 'sparepart_inquiry'
  | 'device_detail'
  | 'knowledge_query'      // 工艺/SOP/规范 类
  | 'predict_risk'         // 预测性
  | 'auto_action'          // 想要执行操作(派工/采购/停机)
  | 'oee_inquiry'          // OEE 综合效率查询
  | 'health_report'        // 生成体检报告
  | 'feedback'             // 反馈/评价
  | 'smalltalk';

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  overall_health: ['健康', '评分', '整体', '总体', '总览', '车间', '情况'],
  alert_inquiry: ['告警', '异常', '问题', '报警', '故障', '警报', '错误'],
  workorder_inquiry: ['工单', '任务', '待办', '派工', '完成', '执行'],
  sparepart_inquiry: ['备件', '库存', '采购', '询价', '低库存', '到货'],
  device_detail: [],  // 依赖设备 ID 匹配
  knowledge_query: ['怎么', '如何', '怎样', 'sop', '手册', '标准', '流程', '方法', '原因', '为什么', '什么是', '作用', '原理', '规范', '注意', '安全'],
  predict_risk: ['预测', '风险', '故障概率', '什么时候', '趋势', '恶化'],
  auto_action: ['帮我', '请帮我', '帮我创建', '帮我生成', '请派工', '请停机', '安排', '发邮件', '通知'],
  oee_inquiry: ['oee', '综合效率', '设备效率', '可用率', '性能率', '良品率', '质量率', '六损'],
  health_report: ['体检', '健康报告', '生成报告', '深度报告', '体检报告', '报告'],
  feedback: ['满意', '不满意', '赞', '踩', '👍', '👎', '好评', '差评', '反馈'],
  smalltalk: ['你好', 'hi', 'hello', '在吗', '你是谁', '能做什么'],
};

export function detectIntent(query: string): Intent {
  const q = query.toLowerCase();
  for (const [intent, kws] of Object.entries(INTENT_KEYWORDS) as [Intent, string[]][]) {
    if (kws.some(kw => q.includes(kw.toLowerCase()))) return intent;
  }
  return 'smalltalk';
}

// ===== 知识库召回 (BM25-lite: 关键词命中数 + 类别加权) =====
export interface RecallHit {
  chunk: KnowledgeChunk;
  score: number;
  matchedKeywords: string[];
}

export function recallKnowledge(query: string, topK = 3, category?: KnowledgeCategory): RecallHit[] {
  const q = query.toLowerCase();
  const tokens = q.split(/[\s,，。.?!？、]+/).filter(Boolean);
  const hits: RecallHit[] = KNOWLEDGE_BASE.map(chunk => {
    const matched: string[] = [];
    let score = 0;
    for (const kw of chunk.keywords) {
      if (q.includes(kw.toLowerCase()) || tokens.some(t => kw.toLowerCase().includes(t))) {
        matched.push(kw);
        score += 2;
      }
    }
    if (chunk.title.toLowerCase().includes(q)) score += 3;
    if (category && chunk.category === category) score += 1;
    if (score === 0) return null;
    return { chunk, score, matchedKeywords: matched };
  }).filter((x): x is RecallHit => !!x);
  return hits.sort((a, b) => b.score - a.score).slice(0, topK);
}

// ===== 工具调用链 (Plan) =====
export interface AgentStep {
  type: 'think' | 'tool' | 'recall' | 'compose';
  label: string;
  detail?: string;
  toolCall?: ToolCall;
  toolResult?: ToolResult;
  citations?: KnowledgeChunk[];
}

export interface AgentPlan {
  intent: Intent;
  /** 工具调用规划 (按顺序) */
  toolPlan: ToolCall[];
  /** 知识库检索 (按类别过滤) */
  recallCategory?: KnowledgeCategory;
  /** 命中的设备 ID (若有) */
  deviceMatch?: string;
  steps: AgentStep[];
  /** 最终自然语言回复 */
  finalAnswer: string;
  /** 引用 */
  citations: Citation[];
}

function findDeviceId(query: string, ctx: ToolContext): string | undefined {
  const q = query.toUpperCase();
  return ctx.devices.find(d =>
    q.includes(d.id.toUpperCase()) || query.includes(d.name)
  )?.id;
}

function buildToolPlan(intent: Intent, query: string, ctx: ToolContext): { tools: ToolCall[]; deviceMatch?: string } {
  const deviceMatch = findDeviceId(query, ctx);
  switch (intent) {
    case 'overall_health':
      return {
        tools: [
          { name: 'query_devices', args: {} },
          { name: 'query_alerts', args: { level: 'critical' } },
        ],
      };
    case 'alert_inquiry':
      return {
        tools: [
          { name: 'query_alerts', args: { level: query.includes('严重') || query.includes('紧急') || query.includes('critical') ? 'critical' : undefined, limit: 5 } },
        ],
      };
    case 'workorder_inquiry':
      return {
        tools: [
          { name: 'query_workorders', args: query.includes('待') ? { status: 'pending' } : { status: 'in_progress' } },
        ],
      };
    case 'sparepart_inquiry':
      return {
        tools: [
          { name: 'query_spareparts', args: { lowStock: query.includes('低') || query.includes('不足') } },
        ],
      };
    case 'device_detail':
      if (deviceMatch) {
        return {
          tools: [{ name: 'query_device_detail', args: { deviceId: deviceMatch } }],
          deviceMatch,
        };
      }
      return { tools: [{ name: 'query_devices', args: {} }] };
    case 'predict_risk':
      return {
        tools: [
          { name: 'query_devices', args: { maxScore: 75 } },
          { name: 'query_alerts', args: { level: 'warning' } },
        ],
      };
    case 'auto_action':
      if (deviceMatch && (query.includes('工单') || query.includes('派工') || query.includes('检修'))) {
        return {
          tools: [
            { name: 'query_device_detail', args: { deviceId: deviceMatch } },
            { name: 'create_workorder', args: { deviceId: deviceMatch, priority: 'high', reason: 'Copilot 自动派单' } },
          ],
          deviceMatch,
        };
      }
      return { tools: [] };
    case 'oee_inquiry': {
      const lineMatch = ctx.devices.find(d => query.includes(d.line ?? ''))?.line;
      return {
        tools: [{ name: 'query_oee', args: { line: lineMatch } }],
      };
    }
    case 'health_report': {
      if (deviceMatch) {
        return {
          tools: [
            { name: 'query_device_detail', args: { deviceId: deviceMatch } },
            { name: 'generate_health_report', args: { deviceId: deviceMatch } },
          ],
          deviceMatch,
        };
      }
      return { tools: [{ name: 'query_devices', args: { maxScore: 80 } }] };
    }
    case 'feedback':
      return { tools: [{ name: 'submit_feedback', args: { rating: query.includes('不满意') || query.includes('差') || query.includes('👎') ? 'down' : 'up', answerId: 'last', reason: query } }] };
    default:
      return { tools: [] };
  }
}

function pickCategory(intent: Intent): KnowledgeCategory | undefined {
  switch (intent) {
    case 'knowledge_query': return 'manual';
    case 'sparepart_inquiry': return 'policy';
    case 'predict_risk': return 'standard';
    case 'overall_health': return 'standard';
    case 'oee_inquiry': return 'standard';
    case 'health_report': return 'manual';
    default: return undefined;
  }
}

/** 拼装最终答案 (模拟 LLM 输出,基于工具结果 + 知识库) */
function compose(
  intent: Intent,
  _query: string,
  toolResults: ToolResult[],
  recallHits: RecallHit[],
  _deviceMatch?: string,
): { answer: string; citations: Citation[] } {
  const citations: Citation[] = recallHits.map((h) => ({
    id: h.chunk.id,
    title: h.chunk.title,
    page: `${h.chunk.ref} · ${h.chunk.source}`,
    text: h.chunk.content.slice(0, 80) + '...',
  }));

  // 引入工具结果
  const detailRes = toolResults.find(r => r.name === 'query_device_detail' && r.ok);
  const devicesRes = toolResults.find(r => r.name === 'query_devices' && r.ok);
  const alertsRes = toolResults.find(r => r.name === 'query_alerts' && r.ok);
  const woRes = toolResults.find(r => r.name === 'query_workorders' && r.ok);
  const partsRes = toolResults.find(r => r.name === 'query_spareparts' && r.ok);
  const createWORes = toolResults.find(r => r.name === 'create_workorder' && r.ok);
  const oeeRes = toolResults.find(r => r.name === 'query_oee' && r.ok);
  const healthRes = toolResults.find(r => r.name === 'generate_health_report' && r.ok);
  const feedbackRes = toolResults.find(r => r.name === 'submit_feedback' && r.ok);

  switch (intent) {
    case 'overall_health': {
      const list = dataAs<Device>(devicesRes);
      const running = list.filter(d => d.status === 'running').length;
      const warning = list.filter(d => d.status === 'warning').length;
      const stopped = list.filter(d => d.status === 'stopped').length;
      const avg = list.length ? Math.round(list.reduce((s, d) => s + d.healthScore, 0) / list.length) : 0;
      const crit = dataAs<AlertItem>(alertsRes).length;
      return {
        answer: `📊 **车间整体健康度报告**\n\n当前 ${list.length} 台设备中：\n- ✅ 运行中：${running} 台\n- ⚠️ 警告：${warning} 台\n- 🛑 停机：${stopped} 台\n- **平均健康分：${avg}**\n- 🚨 紧急告警：${crit} 条\n\n🔻 **最需关注** (按健康分倒序):\n${list.slice().sort((a, b) => a.healthScore - b.healthScore).slice(0, 3).map((d, i) => `${i + 1}. **${d.id}** ${d.name} - 健康分 ${d.healthScore}`).join('\n') || '—'}\n\n💡 建议：优先处理紧急告警,健康分 < 60 的设备建议立即停机检修。${recallHits[0] ? `\n\n📖 参考: ${recallHits[0].chunk.title}` : ''}`,
        citations,
      };
    }
    case 'alert_inquiry': {
      const list = dataAs<AlertItem>(alertsRes);
      if (list.length === 0) return { answer: '✅ 当前无活动告警,车间状态平稳。', citations };
      return {
        answer: `🚨 **当前告警 (${list.length} 条)**\n\n${list.map((a, i) => `${i + 1}. [${a.level === 'critical' ? '🔴 紧急' : a.level === 'warning' ? '🟠 警告' : '🔵 提示'}] **${a.device}** - ${a.message}\n   ⏰ ${a.time}`).join('\n')}\n\n💡 建议操作: 点击告警旁的【派工】可一键创建工单,或让我帮你派单。`,
        citations,
      };
    }
    case 'workorder_inquiry': {
      const list = dataAs<WorkOrder>(woRes);
      if (list.length === 0) return { answer: '✅ 当前无相关工单。', citations };
      return {
        answer: `📋 **工单列表 (${list.length} 张)**\n\n${list.map((w, i) => `${i + 1}. **${w.id}** - ${w.device}\n   状态: ${w.status === 'pending' ? '待处理' : w.status === 'in_progress' ? '进行中' : '已完成'} | 优先级: ${w.priority === 'high' ? '🔴 高' : w.priority === 'medium' ? '🟠 中' : '🟢 低'} | 责任人: ${w.assignee}\n   ${w.description.slice(0, 60)}`).join('\n\n')}`,
        citations,
      };
    }
    case 'sparepart_inquiry': {
      const list = dataAs<SparePart>(partsRes);
      if (list.length === 0) return { answer: '✅ 备件库存充足,暂无低库存提醒。', citations };
      return {
        answer: `📦 **备件清单 (${list.length} 项)**\n\n${list.map((p, i) => `${i + 1}. **${p.partName}** - ${p.device}\n   库存: ${p.stock} ${p.stock < 5 ? '⚠️' : ''} | 价格: ${p.price} | 供应商: ${p.supplier}`).join('\n\n')}\n\n💡 可点击【备件需求预测】导出询价单。${recallHits[0] ? `\n📖 参考: ${recallHits[0].chunk.title}` : ''}`,
        citations,
      };
    }
    case 'device_detail': {
      if (!detailRes?.data) {
        return { answer: '❌ 未找到该设备,请检查设备 ID。', citations };
      }
      const d = (detailRes.data as { device: Device }).device;
      const rt = d.realtime;
      const status = d.status === 'running' ? '✅ 运行中' : d.status === 'warning' ? '⚠️ 警告' : d.status === 'stopped' ? '🛑 停机' : '🔧 维修中';
      return {
        answer: `🔍 **${d.id} ${d.name}** 详情\n\n- 状态: ${status}\n- 健康分: **${d.healthScore}** ${d.healthScore >= 80 ? '🟢' : d.healthScore >= 60 ? '🟡' : '🔴'}\n- 产线: ${d.line} | 型号: ${d.model}\n- 最近保养: ${d.lastMaintenance}\n${rt ? `- 振动: ${rt.vibration} mm/s\n- 温度: ${rt.temperature} °C\n- 负载: ${rt.load} %\n- 电流: ${rt.current} A` : ''}\n\n${d.prediction ? `💡 AI 预测: ${d.prediction}` : ''}\n\n${recallHits[0] ? `📖 **推荐阅读**: ${recallHits[0].chunk.title}\n${recallHits[0].chunk.content}` : ''}`,
        citations,
      };
    }
    case 'predict_risk': {
      const list = dataAs<Device>(devicesRes);
      if (list.length === 0) return { answer: '🎉 当前无高风险设备,所有设备健康分均 ≥ 75。', citations };
      return {
        answer: `🔮 **风险预测 (健康分 < 75)**\n\n${list.slice(0, 5).map((d, i) => `${i + 1}. **${d.id}** ${d.name}\n   健康分: ${d.healthScore} | 趋势: ${d.healthTrend === 'down' ? '↘️ 下降' : d.healthTrend === 'up' ? '↗️ 上升' : '→ 平稳'}\n   ${d.prediction || '暂无预测'}`).join('\n\n')}\n\n${recallHits[0] ? `📖 **建议措施**: ${recallHits[0].chunk.title}\n${recallHits[0].chunk.content}` : ''}`,
        citations,
      };
    }
    case 'auto_action': {
      if (createWORes?.ok) {
        const d = createWORes.data as { id: string; device: string; priority: string; title: string };
        return {
          answer: `✅ **已自动创建工单**\n\n${createWORes.summary}\n\n📋 工单详情:\n- ID: ${d.id}\n- 设备: ${d.device}\n- 优先级: ${d.priority === 'high' ? '🔴 高' : '🟠 中'}\n- 标题: ${d.title}\n\n💡 责任人将收到通知,工单已进入【待派工】队列。${recallHits[0] ? `\n\n📖 相关 SOP: ${recallHits[0].chunk.title}` : ''}`,
          citations,
        };
      }
      return { answer: '⚠️ 抱歉,无法识别您要执行的操作。请明确设备 ID 与动作(如: 帮 CNC-001 派工)。', citations };
    }
    case 'knowledge_query': {
      if (recallHits.length === 0) {
        return { answer: '🤔 未在知识库中找到直接答案。请尝试更具体的关键词(如"主轴轴承更换"、"伺服过载 SOP"等)。', citations };
      }
      const top = recallHits[0];
      return {
        answer: `📖 **${top.chunk.title}**\n> 来源: ${top.chunk.source} · ${top.chunk.ref}\n\n${top.chunk.content}\n\n${recallHits.length > 1 ? `\n---\n\n📚 **相关文档**:\n${recallHits.slice(1).map((h, i) => `${i + 1}. ${h.chunk.title} (匹配关键词: ${h.matchedKeywords.join(', ')})`).join('\n')}` : ''}`,
        citations,
      };
    }
    case 'smalltalk':
    default:
      return {
        answer: `👋 你好!我是 GenAI 维保助手,可以帮你:\n\n- 📊 查看车间整体健康度\n- 🚨 查询和处理告警\n- 📋 管理工单(创建/派工/跟踪)\n- 📦 备件库存与采购建议\n- 🔍 查询设备详情 (如: CNC-001)\n- 📖 检索维护手册/SOP (如: 怎么换主轴轴承)\n- 🔮 预测设备风险\n- ⚡ 自动派工 (如: 帮 CNC-001 派工)\n- 📈 查询 OEE (如: 车间 OEE 怎么样)\n- 📋 生成体检报告 (如: 给 CNC-001 生成体检报告)\n\n试试问我:"车间整体健康度怎么样"或"CNC-001 详情"`,
        citations,
      };
    case 'oee_inquiry': {
      if (!oeeRes?.data) return { answer: '❌ 暂未取到 OEE 数据,请稍后再试。', citations };
      const d = oeeRes.data as { oee: number; availability: number; performance: number; quality: number; count: number; period: string };
      const level = d.oee >= 85 ? '🟢 世界级' : d.oee >= 65 ? '🟡 良好' : d.oee >= 50 ? '🟠 偏低' : '🔴 待提升';
      return {
        answer: `📈 **OEE 智能分析**\n\n- 综合 OEE: **${d.oee}%** (${level})\n- 可用率 A: ${d.availability}%\n- 性能 P: ${d.performance}%\n- 质量 Q: ${d.quality}%\n- 设备基数: ${d.count} 台\n- 周期: ${d.period}\n\n💡 **AI 归因建议**:\n- 距世界级 85% 差距 ${Math.max(0, 85 - d.oee).toFixed(1)}%,主要损失在 ${d.availability < 90 ? '可用率' : d.performance < 90 ? '性能' : '质量'}。\n- 建议优先排查 ${d.availability < 90 ? '设备停机根因,推行 TPM' : d.performance < 90 ? '节拍匹配与切削参数' : '首件检验 + SPC 过程控制'}。\n\n🔗 完整分析见 [OEE 智能分析页](/oee)。`,
        citations,
      };
    }
    case 'health_report': {
      if (!healthRes?.data) {
        const list = dataAs<Device>(devicesRes);
        return {
          answer: `📋 **需要为哪台设备生成体检报告?**\n\n以下设备可生成报告 (健康分 < 80):\n\n${list.slice(0, 6).map((d, i) => `${i + 1}. **${d.id}** ${d.name} - 健康分 ${d.healthScore}`).join('\n') || '暂无可生成报告的设备'}\n\n请告诉我具体设备 ID (如: CNC-001)`,
          citations,
        };
      }
      const d = healthRes.data as { device: Device; figures: string[]; generatedAt: number; reportUrl: string };
      return {
        answer: `📋 **${d.device.id} 体检报告已生成**\n\n- 健康分: **${d.device.healthScore}**\n- 包含 4 张附图: ${d.figures.join('、')}\n- 生成时间: ${new Date(d.generatedAt).toLocaleString('zh-CN')}\n\n🔗 [点击查看完整报告 + 数据溯源](${d.reportUrl})\n\n${recallHits[0] ? `📖 **建议阅读**: ${recallHits[0].chunk.title}\n${recallHits[0].chunk.content}` : ''}`,
        citations,
      };
    }
    case 'feedback': {
      return {
        answer: feedbackRes?.ok
          ? `🙏 感谢您的反馈!${feedbackRes.summary}\n\n反馈将用于模型微调,帮助 AI 持续提升回答质量。`
          : '⚠️ 反馈提交失败,请稍后重试。',
        citations,
      };
    }
  }
}

/** 主入口:运行一次完整 Agent,返回规划 + 工具结果 + 知识库 + 答案 */
export function runAgent(query: string, ctx: ToolContext, history: ChatTurn[] = []): AgentPlan {
  // P9-1: 多轮上下文增强
  //   - 上一轮提到的设备 ID 自动带入本轮
  //   - 代词 ("它"/"这个") 自动指向上一轮的设备
  //   - 上一轮的最终答案作为额外 context 进入 prompt
  const enrichedQuery = enrichQueryWithHistory(query, history);
  const lastAssistantDevice = [...history].reverse().find((t) => t.role === 'assistant' && t.deviceHint)?.deviceHint;

  const intent = detectIntent(enrichedQuery);
  const { tools, deviceMatch: matchedFromQuery } = buildToolPlan(intent, enrichedQuery, ctx);
  // 优先使用本轮匹配, 缺失时回退到上一轮
  const deviceMatch = matchedFromQuery ?? lastAssistantDevice;
  const recallCategory = pickCategory(intent);

  // 执行工具调用
  const toolResults: ToolResult[] = tools.map(t => {
    const impl = toolImplementations[t.name];
    return impl ? impl(t.args, ctx) : { name: t.name, ok: false, summary: '工具未实现' };
  });

  // 知识库召回
  const recallHits = recallKnowledge(enrichedQuery, 3, recallCategory);

  // 拼装步骤 (用于 UI 可视化)
  const historyHint = enrichedQuery !== query
    ? `,已注入 ${history.length} 轮上下文${deviceMatch ? `(设备 ${deviceMatch})` : ''}`
    : '';
  const steps: AgentStep[] = [
    { type: 'think', label: '意图识别', detail: `识别为「${intent}」,准备调用 ${tools.length} 个工具 + 知识库检索${historyHint}` },
    ...tools.map((t, i) => ({
      type: 'tool' as const,
      label: `工具调用 ${i + 1}/${tools.length}: ${t.name}`,
      detail: JSON.stringify(t.args),
      toolCall: t,
      toolResult: toolResults[i],
    })),
    {
      type: 'recall',
      label: `知识库检索 (top 3)`,
      detail: `召回类别: ${recallCategory ?? '全部'}`,
      citations: recallHits.map(h => h.chunk),
    },
    { type: 'compose', label: 'LLM 拼装答案', detail: '基于工具结果 + 知识库生成最终回复' },
  ];

  // 拼装最终答案
  const { answer, citations } = compose(intent, query, toolResults, recallHits, deviceMatch);

  return {
    intent,
    toolPlan: tools,
    recallCategory,
    deviceMatch,
    steps,
    finalAnswer: answer,
    citations,
  };
}

// ===== P9-1 多轮上下文增强 =====
const PRONOUNS = ['它', '这个', '那个', '该', '此', '这台', '那台', '上面', '前者', '其'];

/**
 * 用上一轮 deviceHint + answer 注入到当前 query 前缀
 * 例: query = "它的健康分呢" + history = [{deviceHint: 'CNC-A03'}]
 *  → enriched = "[上下文: 设备 CNC-A03] 它的健康分呢"
 */
function enrichQueryWithHistory(query: string, history: ChatTurn[]): string {
  if (history.length === 0) return query;

  const lastAssistantWithDevice = [...history].reverse()
    .find((t) => t.role === 'assistant' && t.deviceHint);

  // 包含代词 + 上一轮有设备 → 注入设备 ID
  const hasPronoun = PRONOUNS.some((p) => query.includes(p));
  if (hasPronoun && lastAssistantWithDevice?.deviceHint) {
    return `[上下文: 上轮涉及设备 ${lastAssistantWithDevice.deviceHint}] ${query}`;
  }

  // 不带代词但 query 很短 (<8 字符) 也可能是在追问, 注入上一轮答案摘要
  if (query.trim().length < 8 && history.length > 0) {
    const lastAnswer = [...history].reverse().find((t) => t.role === 'assistant');
    if (lastAnswer) {
      const snippet = lastAnswer.content.slice(0, 80).replace(/\n/g, ' ');
      return `[上下文补充: "${snippet}..."] ${query}`;
    }
  }

  return query;
}

/** 供 ChatInterface 调用, 给定历史 deviceHint 后给最终答案补一下 */
export function annotatePlanWithHistory(plan: AgentPlan, history: ChatTurn[]): AgentPlan {
  if (plan.deviceMatch) return plan;
  const last = [...history].reverse().find((t) => t.role === 'assistant' && t.deviceHint);
  if (last?.deviceHint) {
    return { ...plan, deviceMatch: last.deviceHint };
  }
  return plan;
}
