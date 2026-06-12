/**
 * Copilot 知识库
 * 与设计文档 §4.2 RAG 检索增强 / §4.3 知识库治理 对齐
 *
 * 在 Demo 阶段使用前端内置的"模拟知识库"以驱动语义检索。
 * 每条知识片段包含: id / 标题 / 关键词 / 来源 / 内容摘要 / 适用设备类型。
 */
export type KnowledgeCategory =
  | 'manual'           // 设备维护手册
  | 'case'             // 历史维修案例
  | 'standard'         // 工艺标准/SOP
  | 'safety'           // 安全规范
  | 'spec'             // 设备规格
  | 'policy';          // 管理制度

export interface KnowledgeChunk {
  id: string;
  title: string;
  category: KnowledgeCategory;
  /** 用于触发召回的关键词列表 (中文/英文) */
  keywords: string[];
  /** 适用设备型号/类型, 空数组 = 通用 */
  deviceTypes: string[];
  /** 内容摘要 (Markdown) */
  content: string;
  /** 来源描述 */
  source: string;
  /** 文档页码/章节 */
  ref: string;
  /** 知识版本 (用于审核流) */
  version: string;
}

export const KNOWLEDGE_BASE: KnowledgeChunk[] = [
  // ============ 维护手册 ============
  {
    id: 'kb-001',
    title: 'CNC 主轴轴承更换标准作业指南',
    category: 'manual',
    keywords: ['主轴', '轴承', 'skf', 'cnc', '振动', '温度', '更换', '拆装'],
    deviceTypes: ['CNC', '加工中心'],
    source: 'FANUC Series 0i-MF 维修手册 v3.2',
    ref: '第 7 章 §7.3 主轴单元',
    version: 'v3.2 / 2024-09',
    content: `**适用症状**: 主轴振动 > 4.5 mm/s, 温度 > 75°C, 伴有异响。

**作业流程** (建议工时 4-6h):
1. 停机断电 5min, 拆下主轴电机护罩
2. 使用专用拉马 (SKF TMBS 100) 拆卸旧轴承
3. 检测绝缘电阻 ≥ 100MΩ (500V 摇表)
4. 新轴承加热至 80°C 装配 (SKF 6004-2RS)
5. 跑合 30min, 测温升 < 15°C

**关键扭矩**: 主轴锁紧螺母 35 N·m, 端盖螺栓 12 N·m。`,
  },
  {
    id: 'kb-002',
    title: '伺服驱动器过载告警处置 SOP',
    category: 'standard',
    keywords: ['伺服', '驱动器', '过载', '报警', 'err-04', '电流', '负载'],
    deviceTypes: ['机器人', 'CNC', 'AGV'],
    source: '安川 Σ-7 系列故障代码手册',
    ref: '第 4 章 报警代码表',
    version: 'v2.1 / 2025-01',
    content: `**触发告警**: A.04 (过载) / A.32 (过电流) / A.C1 (再生过载)。

**排查思路**:
- \`机械侧\` 优先: 检查导轨润滑、丝杠预紧、联轴器同轴度
- \`电气侧\`: 相间绝缘 ≥ 10MΩ, 编码器反馈线无破损
- \`参数侧\`: 加减速时间常数 ≤ 200ms, 电子齿轮比匹配

**复位流程**: 控制电源 OFF → 等 5min → ON, 不允许带电复位。`,
  },
  {
    id: 'kb-003',
    title: '液压系统油温异常诊断流程',
    category: 'standard',
    keywords: ['液压', '油温', '冷却器', '压力', '油液', '泄漏', '压机'],
    deviceTypes: ['液压机', '注塑机'],
    source: 'Bosch Rexroth 液压系统维护指南',
    ref: '§5.2 油温控制',
    version: 'v1.5 / 2024-06',
    content: `**正常油温**: 35-55°C, 报警阈值 65°C, 停机阈值 75°C。

**温升过快的 5 大原因**:
1. 冷却器堵塞 (清洗周期 3 个月)
2. 溢流阀设定压力过高
3. 油液污染 (NAS 9 级需换油)
4. 油箱液位过低
5. 电磁换向阀内泄

**应急措施**: 降负载至 60% 运行, 启动辅助冷却。`,
  },
  {
    id: 'kb-004',
    title: '机器人减速机漏油处理案例',
    category: 'case',
    keywords: ['机器人', '减速机', '漏油', 'rv', '谐波', '油脂', '密封圈'],
    deviceTypes: ['机器人'],
    source: '车间 2024-12 维修档案 #A0451',
    ref: '案例 #A0451',
    version: '2024-12-15',
    content: `**设备**: ABB IRB-6700 #6轴
**现象**: RV 减速机输入端漏油, 油迹 30cm²
**根因**: 密封圈 (O-Ring 35×3) 老化龟裂

**处置**:
- 拆解 J6 轴, 更换密封圈 + 加注 SKF LGEP-2 润滑脂 120g
- 工时 3h, 备件成本 ¥280

**预防**: 季度巡检增加油脂量抽样。`,
  },
  {
    id: 'kb-005',
    title: 'AGV 导航失联告警处置',
    category: 'case',
    keywords: ['agv', '导航', '失联', 'wifi', '二维码', '调度', 'slam'],
    deviceTypes: ['AGV'],
    source: '极智嘉 P800 运维手册 §3.4',
    ref: '§3.4 通信故障',
    version: 'v2.0 / 2025-02',
    content: `**典型告警**: COMM_LOST / MAP_MISMATCH / OBSTACLE_TIMEOUT

**处置路径**:
1. 检查 AP 信号强度 ≥ -65dBm
2. 核对地图版本号与调度一致
3. 重启车载控制器 (30s 断电)
4. 必要时手动切换至磁条导引降级模式

**升级建议**: 双频 AP 改造, 减少 2.4G 干扰。`,
  },
  {
    id: 'kb-006',
    title: '数控机床精度补偿参数表',
    category: 'spec',
    keywords: ['精度', '补偿', '反向间隙', '螺距', '光栅尺', 'cnc'],
    deviceTypes: ['CNC'],
    source: '海德汉 TNC 640 参数手册',
    ref: '参数表 MP7530.x',
    version: 'v4.1 / 2024-11',
    content: `**关键补偿项**:
| 参数 | 项号 | 周期 |
|------|------|------|
| 反向间隙 | MP7300 | 季度 |
| 螺距误差 | MP7530 | 半年 |
| 垂直度 | MP7510 | 年 |
| 光栅尺校准 | MP7110 | 季度 |

**精度验收**: 圆度 ≤ 0.005mm, 重复定位 ≤ 0.003mm。`,
  },
  {
    id: 'kb-007',
    title: '高温季节设备预防性维护清单',
    category: 'standard',
    keywords: ['夏季', '高温', '预防', '维护', '保养', '季节性'],
    deviceTypes: ['CNC', '机器人', '液压机', 'AGV'],
    source: 'EHS 部门 季节性维护规范',
    ref: 'SOP-EHS-2024-08',
    version: '2024-08-01',
    content: `**6-9 月必查项**:
- 主轴/液压油冷却器清洗
- 电柜空调滤网清洁
- 控制柜密封性 (防止凝露)
- 户外 AGV 电池仓温控检测

**建议工时**: 单台 1-2h, 安排在 7 月 / 8 月各一轮。`,
  },
  {
    id: 'kb-008',
    title: '安全: 电柜检修断电 SOP',
    category: 'safety',
    keywords: ['安全', '电柜', '断电', '挂牌', 'lockout', '检修', '触电'],
    deviceTypes: ['CNC', '机器人', '液压机', 'AGV'],
    source: 'EHS 安全操作规程 LOTO-01',
    ref: 'LOTO §1.3',
    version: '2024-04',
    content: `**必须执行的 7 步**:
1. 停机 + 关闭主断路器
2. 验电 (使用合格验电器)
3. 挂 "禁止合闸" 牌
4. 上锁 (每人一锁)
5. 携带工作票
6. 完工后逆向 7 步解锁
7. 监护人在场

**零容忍**: 带电检修一律停工, 责任到人。`,
  },
  {
    id: 'kb-009',
    title: '备件采购申请审批流程',
    category: 'policy',
    keywords: ['备件', '采购', '审批', '流程', '询价', '入库'],
    deviceTypes: [],
    source: '设备管理部 制度文件 PROC-2025',
    ref: '§3 采购流程',
    version: '2025-01',
    content: `**三级审批**:
| 金额 (元) | 审批人 |
|-----------|--------|
| < 5,000   | 班组长 |
| 5,000-50,000 | 部门经理 |
| > 50,000 | 总工 + 采购总监 |

**周期**: 询价 3 天 + 审批 2 天 + 到货 7-15 天 (进口件 30+ 天)。`,
  },
  {
    id: 'kb-010',
    title: 'AI 健康分模型说明',
    category: 'standard',
    keywords: ['健康分', 'ai', '评分', '模型', '预测', '阈值'],
    deviceTypes: [],
    source: 'GenAI-ELM 模型说明 v2.3',
    ref: '§6 健康评估',
    version: 'v2.3 / 2026-04',
    content: `**评分维度** (加权):
- 振动趋势 25%
- 温度趋势 20%
- 电流稳定性 15%
- 工艺一致性 20%
- 维护历史 20%

**阈值**: ≥80 健康, 60-79 关注, <60 危险。

**预测**: 基于 LightGBM + LSTM 集成, R² = 0.91。`,
  },
];

export const CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  manual: '维护手册',
  case: '维修案例',
  standard: 'SOP/标准',
  safety: '安全规范',
  spec: '设备规格',
  policy: '管理制度',
};

export const CATEGORY_COLORS: Record<KnowledgeCategory, string> = {
  manual: 'blue',
  case: 'purple',
  standard: 'green',
  safety: 'red',
  spec: 'cyan',
  policy: 'gold',
};
