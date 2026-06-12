import React from 'react';
import { Building2, GitBranch, Boxes, Cpu } from 'lucide-react';
import type { NodeType } from '../../types';

export const TYPE_LABELS: Record<NodeType, string> = {
  workshop: '车间', line: '产线', category: '设备类', device: '设备',
};

export const TYPE_COLORS: Record<NodeType, string> = {
  workshop: 'bg-blue-50 text-blue-600 border-blue-200',
  line: 'bg-indigo-50 text-indigo-600 border-indigo-200',
  category: 'bg-orange-50 text-orange-600 border-orange-200',
  device: 'bg-green-50 text-green-600 border-green-200',
};

export const TYPE_ICONS: Record<NodeType, React.ReactNode> = {
  workshop: <Building2 size={12} />,
  line: <GitBranch size={12} />,
  category: <Boxes size={12} />,
  device: <Cpu size={12} />,
};

export const VALID_PARENT_TYPES: Record<NodeType, NodeType[]> = {
  workshop: ['line', 'category', 'device'],
  line: ['category', 'device'],
  category: ['device'],
  device: [],
};
