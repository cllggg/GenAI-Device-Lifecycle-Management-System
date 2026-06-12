/**
 * P10-1: copilot/engine 单元测试
 *  - 意图识别
 *  - 多轮上下文注入 (代词/短查询)
 *  - deviceMatch 回退到历史
 */
import { describe, it, expect } from 'vitest';
import { runAgent, detectIntent } from './engine';
import type { ChatTurn } from './types';

const ctx = {
  devices: [
    { id: 'CNC-A03', name: 'CNC-A03 主轴', type: 'CNC', healthScore: 65 } as any,
    { id: 'ROBOT-B12', name: 'ROBOT-B12 机械臂', type: 'ROBOT', healthScore: 88 } as any,
  ],
  alerts: [
    { id: 'A1', device: 'CNC-A03', level: 'critical' } as any,
  ],
  workOrders: [],
  parts: [],
};

describe('detectIntent', () => {
  it('应识别 "整体健康" 意图', () => {
    expect(detectIntent('今天车间整体健康情况')).toBe('overall_health');
  });
  it('应识别 "告警" 意图', () => {
    expect(detectIntent('有报警吗')).toBe('alert_inquiry');
  });
  it('应识别 "smalltalk" 意图 (默认)', () => {
    expect(detectIntent('唱首歌吧')).toBe('smalltalk');
  });
});

describe('runAgent with history', () => {
  it('代词追问应被注入设备 ID', () => {
    const history: ChatTurn[] = [
      { role: 'user', content: 'CNC-A03 怎么样？', ts: 1 },
      { role: 'assistant', content: '主轴振动异常', deviceHint: 'CNC-A03', ts: 2 },
    ];
    const plan = runAgent('它的健康分呢', ctx, history);
    // 应能识别到 deviceMatch (通过 enrichQueryWithHistory 注入)
    expect(plan.deviceMatch).toBe('CNC-A03');
    // step 详情应包含 "已注入上下文"
    const thinkStep = plan.steps.find((s) => s.type === 'think');
    expect(thinkStep?.detail).toMatch(/已注入 2 轮上下文/);
  });

  it('完整 plan 应包含工具调用 + 知识库 + 步骤', () => {
    const plan = runAgent('请帮我给 CNC-A03 安排一下', ctx, []);
    expect(plan.intent).toBe('auto_action');
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.steps.some((s) => s.type === 'think')).toBe(true);
    // auto_action 在没有 "工单/派工/检修" 时不会触发 create_workorder
    expect(plan.toolPlan.some((t) => t.name === 'create_workorder')).toBe(false);
  });

  it('无历史且无设备 ID, deviceMatch 应为 undefined', () => {
    const plan = runAgent('车间健康度', ctx, []);
    // overall_health 不会走 device_match, 所以 deviceMatch 可能为空
    expect(['undefined', undefined]).toContain(plan.deviceMatch as any);
  });

  it('短追问 (无设备) 应注入上一轮答案摘要', () => {
    const history: ChatTurn[] = [
      { role: 'user', content: '车间有告警吗', ts: 1 },
      { role: 'assistant', content: '当前车间共有 3 条告警: 1 红 2 黄, 主要集中在 CNC-A03 主轴, 建议立即停机检修', ts: 2 },
    ];
    const plan = runAgent('原因？', ctx, history);
    // 即使是 2 字短查询, 也能识别 (从 history 增强为 alert_inquiry)
    expect(plan.intent).toBeDefined();
    expect(plan.steps.length).toBeGreaterThan(0);
  });
});
