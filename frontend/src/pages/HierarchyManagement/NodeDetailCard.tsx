import React from 'react';
import { Card, Tag, Space, Button, Tooltip, Popconfirm } from 'antd';
import { Plus, Edit3, Trash2, ChevronRight } from 'lucide-react';
import type { AssetNode } from '../../types';
import { TYPE_ICONS, TYPE_LABELS, VALID_PARENT_TYPES } from './constants';

interface DetailRowProps {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}

export const DetailRow: React.FC<DetailRowProps> = ({ label, value, mono }) => (
  <div className="flex items-start gap-3 text-sm">
    <span className="text-slate-400 w-20 shrink-0 text-xs">{label}</span>
    <span className={`text-slate-800 flex-1 ${mono ? 'font-mono text-xs' : ''}`}>{value}</span>
  </div>
);

interface NodeDetailCardProps {
  node: AssetNode;
  breadcrumb: AssetNode[];
  onEdit: () => void;
  onDelete: () => void;
  onAddChild: () => void;
}

/**
 * 节点详情卡片 - 展示节点 meta + 面包屑 + 操作按钮
 */
export const NodeDetailCard: React.FC<NodeDetailCardProps> = ({
  node, breadcrumb, onEdit, onDelete, onAddChild,
}) => {
  const childrenCount = node.children?.length || 0;
  const canHaveChildren = VALID_PARENT_TYPES[node.type].length > 0;
  return (
    <Card
      size="small"
      title={
        <span className="text-sm font-semibold flex items-center gap-2">
          {TYPE_ICONS[node.type]} 节点详情
        </span>
      }
      extra={
        <Space size="small">
          {canHaveChildren && (
            <Tooltip title={`新增子节点 (${VALID_PARENT_TYPES[node.type].map(t => TYPE_LABELS[t]).join('/')})`}>
              <Button size="small" icon={<Plus size={14} />} onClick={onAddChild} />
            </Tooltip>
          )}
          <Tooltip title="编辑">
            <Button size="small" icon={<Edit3 size={14} />} onClick={onEdit} />
          </Tooltip>
          <Popconfirm title="确定删除此节点？" description="子节点也会被一并删除" onConfirm={onDelete} okType="danger">
            <Button size="small" danger icon={<Trash2 size={14} />} />
          </Popconfirm>
        </Space>
      }
    >
      {/* 路径面包屑 */}
      {breadcrumb.length > 1 && (
        <div className="text-xs text-slate-500 mb-3 flex flex-wrap items-center gap-1">
          {breadcrumb.map((b, i) => (
            <span key={b.key} className="flex items-center gap-1">
              <Tag color={
                b.type === 'workshop' ? 'blue' :
                b.type === 'line' ? 'indigo' :
                b.type === 'category' ? 'orange' : 'green'
              } className="!m-0">
                {TYPE_LABELS[b.type]}
              </Tag>
              <span className={i === breadcrumb.length - 1 ? 'text-slate-800 font-medium' : ''}>{b.title}</span>
              {i < breadcrumb.length - 1 && <ChevronRight size={12} className="text-slate-300" />}
            </span>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <DetailRow label="节点 Key" value={node.key} mono />
        <DetailRow label="类型" value={
          <Tag color={
            node.type === 'workshop' ? 'blue' :
            node.type === 'line' ? 'indigo' :
            node.type === 'category' ? 'orange' : 'green'
          }>
            {TYPE_LABELS[node.type]}
          </Tag>
        } />
        <DetailRow label="名称" value={node.title} />
        {node.meta?.model && <DetailRow label="型号" value={node.meta.model} />}
        {node.meta?.location && <DetailRow label="位置" value={node.meta.location} />}
        {node.meta?.healthModelWebhook && (
          <DetailRow label="健康模型" value={
            <a href={node.meta.healthModelWebhook} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline text-xs">
              {node.meta.healthModelWebhook}
            </a>
          } />
        )}
        <DetailRow label="子节点" value={
          <span className="text-slate-700">
            {childrenCount}
            {canHaveChildren && (
              <span className="text-xs text-slate-400 ml-1">
                (可添加 {VALID_PARENT_TYPES[node.type].map(t => TYPE_LABELS[t]).join(' / ')})
              </span>
            )}
          </span>
        } />
      </div>
    </Card>
  );
};
