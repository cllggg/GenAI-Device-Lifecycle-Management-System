/**
 * 统一 mock 数据源。
 * 所有页面在初始化时通过 store 加载这里的数据，保证跨页一致性。
 * 当真实后端就绪时，只需把 service 层的实现切换为 fetch 即可。
 */
import type {
  Device, LineStat, AlertItem, WorkOrder, SparePart,
  KbDocument, QAEntry, AssetNode, AppSettings, ChatMessage,
} from '../types';

export const SEED_DEVICES: Device[] = [
  {
    id: 'CNC-001', name: '立式加工中心', model: 'Siemens 840D',
    workshop: 'A车间', line: '1号柔性产线', category: 'CNC加工单元',
    location: 'A车间 - 1号线 - 01工位',
    status: 'running', healthScore: 85, healthTrend: 'down',
    healthDimensions: { spindle: 78, servo: 90, hydraulics: 88, lubrication: 82, electrical: 92 },
    realtime: { vibration: 4.2, temperature: 78, load: 72, current: 28, powerKw: 12.4 },
    thresholds: { temperatureMax: 85, vibrationMax: 4.5, loadMax: 90 },
    hourlyCost: 380,
    lastMaintenance: '2023-10-15',
    image: 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%22/><text x=%2250%22 y=%2258%22 font-size=%2240%22 text-anchor=%22middle%22>🛠️</text></svg>',
    prediction: '主轴振动有上升趋势，建议 3 天内复检',
  },
  {
    id: 'ROBOT-03', name: '焊接机器人手臂', model: 'Kuka KR-16',
    workshop: 'A车间', line: '1号柔性产线', category: '工业机器人',
    location: 'A车间 - 1号线 - 05工位',
    status: 'warning', healthScore: 62, healthTrend: 'stable',
    healthDimensions: { spindle: 70, servo: 48, hydraulics: 65, lubrication: 55, electrical: 72 },
    realtime: { vibration: 3.1, temperature: 65, load: 88, current: 18, powerKw: 6.2 },
    thresholds: { temperatureMax: 75, vibrationMax: 4.0, loadMax: 85 },
    hourlyCost: 280,
    lastMaintenance: '2023-09-20',
    image: 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%22/><text x=%2250%22 y=%2258%22 font-size=%2240%22 text-anchor=%22middle%22>🦾</text></svg>',
    prediction: '关节扭矩预警，月度润滑保养已逾期',
  },
  {
    id: 'CONV-102', name: '主传送带', model: 'Bosch Rexroth TS2',
    workshop: 'B车间', line: '2号装配产线', category: '输送系统',
    location: 'B车间 - 2号线 - 入口',
    status: 'stopped', healthScore: 45, healthTrend: 'down',
    healthDimensions: { spindle: 60, servo: 35, hydraulics: 42, lubrication: 40, electrical: 50 },
    realtime: { vibration: 6.8, temperature: 92, load: 0, current: 0, powerKw: 0 },
    thresholds: { temperatureMax: 80, vibrationMax: 4.5, loadMax: 85 },
    hourlyCost: 520,
    lastMaintenance: '2023-08-05',
    image: 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%22/><text x=%2250%22 y=%2258%22 font-size=%2240%22 text-anchor=%22middle%22>⚙️</text></svg>',
    prediction: '即将发生严重故障，需立即介入',
  },
  {
    id: 'AGV-05', name: '物流 AGV', model: 'MiR 250',
    workshop: 'C车间', line: '3号柔性产线', category: 'AGV',
    location: 'C车间 - 3号线 - 中转区',
    status: 'running', healthScore: 98, healthTrend: 'up',
    healthDimensions: { spindle: 96, servo: 98, hydraulics: 99, lubrication: 97, electrical: 100 },
    realtime: { vibration: 1.2, temperature: 42, load: 35, current: 12, powerKw: 3.2 },
    thresholds: { temperatureMax: 70, vibrationMax: 3.0, loadMax: 80 },
    hourlyCost: 180,
    lastMaintenance: '2024-02-12',
    image: 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%22/><text x=%2250%22 y=%2258%22 font-size=%2240%22 text-anchor=%22middle%22>🤖</text></svg>',
    prediction: '状态良好',
  },
];

export const SEED_LINE_STATS: LineStat[] = [
  { line: 'A车间 - 1号产线', avgHealth: 92, total: 12, warnings: 0 },
  { line: 'A车间 - 2号产线', avgHealth: 78, total: 15, warnings: 2 },
  { line: 'B车间 - 1号产线', avgHealth: 55, total: 10, warnings: 4 },
  { line: 'C车间 - 3号产线', avgHealth: 88, total: 8, warnings: 1 },
];

export const SEED_ALERTS: AlertItem[] = [
  { key: '1', time: '10:23:45', device: 'CNC-001', message: '主轴过热 > 85°C', level: 'critical' },
  { key: '2', time: '10:21:12', device: 'Robot-Arm-03', message: '2号关节扭矩预警', level: 'warning' },
  { key: '3', time: '10:15:00', device: 'Conveyor-02', message: '节拍时间增加', level: 'info' },
];

export const SEED_WORK_ORDERS: WorkOrder[] = [
  {
    id: 'WO-20231025-01', device: 'CNC-001 立式加工中心',
    type: 'repair', priority: 'high', status: 'in_progress',
    assignee: '张工', createdTime: '2023-10-25 09:30',
    description: 'PHM 系统检测到主轴振动预警。',
    history: [
      { time: '2023-10-25 09:30', event: '系统创建 (PHM 报警)', color: 'green' },
      { time: '2023-10-25 09:45', event: '已指派给 张工', color: 'blue' },
      { time: '2023-10-25 10:00', event: '开始处理', color: 'gray' },
    ],
  },
  {
    id: 'WO-20231024-05', device: 'ROBOT-03 协作机器人',
    type: 'maintenance', priority: 'medium', status: 'pending',
    assignee: '待指派', createdTime: '2023-10-24 14:00',
    description: '月度例行润滑保养。',
  },
];

export const SEED_PARTS: SparePart[] = [
  {
    key: '1', partName: '主轴轴承 SKF-6004', device: 'CNC-001 立式加工中心',
    remainingLife: '7 天', status: 'critical', stock: 0,
    price: '¥ 1,280', supplier: 'SKF 中国',
    suggestedQty: 10, estimatedTotal: '¥ 12,800',
  },
  {
    key: '2', partName: '伺服电机编码器', device: 'ROBOT-03 协作机器人',
    remainingLife: '45 天', status: 'warning', stock: 2,
    price: '¥ 3,500', supplier: '发那科',
    suggestedQty: 5, estimatedTotal: '¥ 17,500',
  },
  {
    key: '3', partName: '液压滤芯', device: 'PRESS-05 压力机',
    remainingLife: '12 天', status: 'critical', stock: 5,
    price: '¥ 450', supplier: '派克汉尼汾',
    suggestedQty: 20, estimatedTotal: '¥ 9,000',
  },
];

export const SEED_DOCUMENTS: KbDocument[] = [
  { key: '1', name: 'CNC-001 操作手册 (V2.1).pdf', type: 'PDF', size: '12.4 MB', uploadTime: '2024-03-20 14:30', status: 'completed', progress: 100, vectors: 1250 },
  { key: '2', name: 'Fanuc 伺服电机维修指南.pdf', type: 'PDF', size: '8.2 MB', uploadTime: '2024-03-21 09:15', status: 'processing', progress: 65, vectors: 0 },
  { key: '3', name: '2023Q4 维修日志汇总.xlsx', type: 'Excel', size: '2.1 MB', uploadTime: '2024-03-18 16:45', status: 'completed', progress: 100, vectors: 450 },
];

export const SEED_QA: QAEntry[] = [
  {
    key: '1', question: '报警号 501 伺服过载如何处理？',
    answer: '1. 检查负载是否过大；2. 检查电机电缆是否短路；3. 检查参数 1825。',
    source: '维修手册 P125', category: '电气故障',
    confidence: 0.98, status: 'verified',
  },
  {
    key: '2', question: '如何调整主轴润滑频率？',
    answer: '进入参数设定界面，寻找 NO.1201 参数，修改单位脉冲数值。',
    source: '用户反馈修正', category: '参数调整',
    confidence: 0.85, status: 'pending',
  },
];

export const SEED_HIERARCHY: AssetNode[] = [
  {
    key: 'ws-1', title: 'A车间 (机加工中心)', type: 'workshop',
    children: [
      {
        key: 'line-1', title: '1号柔性自动化产线', type: 'line', parentKey: 'ws-1',
        children: [
          {
            key: 'cat-1', title: 'CNC 加工单元', type: 'category', parentKey: 'line-1',
            children: [
              { key: 'CNC-001', title: 'CNC-001 立式加工中心', type: 'device', parentKey: 'cat-1' },
              { key: 'CNC-002', title: 'CNC-002 立式加工中心', type: 'device', parentKey: 'cat-1' },
            ],
          },
          {
            key: 'cat-2', title: '工业机器人单元', type: 'category', parentKey: 'line-1',
            children: [
              { key: 'ROBOT-03', title: 'ROBOT-03 焊接机器人', type: 'device', parentKey: 'cat-2' },
            ],
          },
        ],
      },
      {
        key: 'line-2', title: '2号装配产线', type: 'line', parentKey: 'ws-1',
        children: [
          {
            key: 'cat-3', title: '传送带系统', type: 'category', parentKey: 'line-2',
            children: [
              { key: 'CONV-102', title: 'CONV-102 主传送带', type: 'device', parentKey: 'cat-3' },
            ],
          },
        ],
      },
    ],
  },
  {
    key: 'ws-2', title: 'B车间 (注塑中心)', type: 'workshop',
    children: [],
  },
];

export const SEED_SETTINGS: AppSettings = {
  language: 'zh-CN',
  theme: 'light',
  refreshRate: '5s',
  model: 'qwen-72b-chat',
  temperature: 0.2,
  topK: 5,
  apiBase: 'http://192.168.1.100:8000/v1',
  autoCreateWorkOrder: true,
  realtimeMultimodal: true,
  quietHours: ['0', '1', '2', '3', '4', '5'],
  notifyChannels: [
    { level: 'critical', app: true, email: true, sms: true },
    { level: 'warning', app: true, email: true, sms: false },
    { level: 'info', app: true, email: false, sms: false },
  ],
};

export const SEED_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    content: '你好！我是你的 GenAI 维保助手。我可以协助你进行故障诊断、查询维保规程以及备件库存。今天有什么可以帮你的吗？',
    timestamp: Date.now(),
  },
];

export const SEED_FEEDBACK: { messageId: string; text: string; timestamp: number }[] = [];
