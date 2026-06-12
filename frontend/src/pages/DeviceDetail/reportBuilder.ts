import type { Device } from '../../types';
import { HEALTH_DIM_LABELS } from './utils';

type DimKey = keyof typeof HEALTH_DIM_LABELS;

interface Advice {
  root: string;
  action: string;
  tool: string;
}

/** 5 维度根因模板 - 根据最差维度生成不同 GenAI 报告 */
const DIM_TO_ADVICE: Record<DimKey, Advice> = {
  spindle: {
    root: '主轴单元振动 ${v}mm/s 与温度 ${t}°C 已超过阈值 ${currentDevice.thresholds?.vibrationMax ?? 4.5}mm/s，谐波特征与轴承早期磨损一致。',
    action: '立即停机检查主轴轴承 (SKF 6004) 的游隙与润滑膜厚度；建议在 24h 内完成振动复测。',
    tool: '推荐先更换 T03 刀具并恢复标准进给倍率 100%，以排除刀具不平衡因素。',
  },
  servo: {
    root: '伺服系统跟随误差偏大、关节扭矩告警，结合关节编码器数据存在爬行特征，疑似谐波减速器内润滑不足。',
    action: '检查 A1/A3 关节减速器油色与含水量，更换 Klüber Isoflex NBU-15 润滑脂。',
    tool: '停机后 4 小时内执行机械回零与精度补偿，避免带载位置误差扩大。',
  },
  hydraulics: {
    root: '液压系统油温 ${t}°C 已临近告警值 80°C，滤油器压差持续升高，阀块响应时间延长。',
    action: '停机更换液压油滤芯 (HC9600FKT8H)，同步清洗油箱磁棒。',
    tool: '建议加装油温在线监测，长期均值超 65°C 需排查冷却器。',
  },
  lubrication: {
    root: '润滑点 6/8 的 LDI 指数低于警戒线 0.8，自动注油器周期异常。',
    action: '立即派工到现场补注 Shell Gadus S2 V220 润滑脂，复位注油器计数。',
    tool: '同时检查 1 号润滑分配阀 (1/16) 是否有堵塞。',
  },
  electrical: {
    root: '主回路电流谐波 THD 偏高 4.2%，功率因数 0.85 低于基准 0.92，变频器 IGBT 温度 ${t}°C 已逼近阈值。',
    action: '检查变频器直流母线电容 ESR，更换老化的散热风扇。',
    tool: '确认最近一次电网谐波评估是否在 3 个月内，必要时加装有源滤波器。',
  },
};

/** 健康维度排序后取最差一维 */
export function pickWorstDim(healthDims: Record<DimKey, number>): { key: DimKey; score: number; label: string } {
  const sorted = (Object.entries(healthDims) as Array<[DimKey, number]>).sort((a, b) => a[1] - b[1]);
  const [key, score] = sorted[0];
  return { key, score, label: HEALTH_DIM_LABELS[key] };
}

/**
 * 合成 GenAI 健康报告 (Markdown)
 *  模板字段:
 *   ${v}             realtime.vibration
 *   ${t}             realtime.temperature
 *   ${l}             realtime.load
 *   ${currentDevice.thresholds?.vibrationMax ?? 4.5}  振动阈值
 *   ${currentDevice.id / .line / .lastMaintenance / .healthScore / .hourlyCost}  设备元数据
 */
export function buildHealthReport(device: Device, worstKey: DimKey): string {
  const advice = DIM_TO_ADVICE[worstKey] ?? DIM_TO_ADVICE.spindle;
  const rt = device.realtime;
  const t = rt?.temperature ?? 0;
  const v = rt?.vibration ?? 0;
  const l = rt?.load ?? 0;
  const vMax = device.thresholds?.vibrationMax ?? 4.5;

  const root = advice.root
    .replace('${v}', v.toFixed(1))
    .replace('${t}', `${t}`)
    .replace('${l}', l.toFixed(0));

  const aiLevel = device.healthScore >= 80
    ? '🟢 正常巡检'
    : device.healthScore >= 60
      ? '🟡 关注'
      : '🔴 立即介入';

  const worstLabel = HEALTH_DIM_LABELS[worstKey];

  // 用一个简单模板字符串构造,保留原始的 ${currentDevice.xxx} 字面量回退
  return `# ${device.id} ${device.name} - AI 健康诊断报告

> **生成时间**: ${new Date().toLocaleString('zh-CN')}
> **当前健康分**: ${device.healthScore}  |  **最差维度**: ${worstLabel} (${device.healthDimensions?.[worstKey] ?? '-'} 分)
> **AI 建议等级**: ${aiLevel}

## 1. 关键发现
- **核心症状**: ${root}
- **关联信号**: 主轴负载 ${l}%、电流 ${rt?.current ?? '-'}A、功率 ${rt?.powerKw ?? '-'}kW
- **历史对比**: 同类设备健康分平均 86，本机 ${device.healthScore}，处于均值线下方 ${86 - device.healthScore} 分

## 2. 根因归因
${advice.action}

## 3. 建议措施
- [ ] **72h 内**: ${advice.action}
- [ ] **下次停机**: ${advice.tool}
- [ ] **预防性工单**: 建议自动创建一张 "${device.id} 设备深度保养" 工单 (普通优先级)

## 4. 关联风险
- 所在产线: ${device.line}
- 最近一次保养: ${device.lastMaintenance}
- 估算停机损失: ¥${device.hourlyCost ?? 0}/h

<!-- vibrationMax=${vMax} -->`;
}
