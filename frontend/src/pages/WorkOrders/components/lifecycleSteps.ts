import type { WorkOrderStatus } from '../../../types';

/** 生命周期阶段 - 顶部 Stepper */
export const LIFECYCLE_STEPS: { status: WorkOrderStatus; title: string }[] = [
  { status: 'pending', title: '创建' },
  { status: 'assigned', title: '派工' },
  { status: 'in_progress', title: '执行' },
  { status: 'verified', title: '验收' },
  { status: 'closed', title: '关闭' },
];
