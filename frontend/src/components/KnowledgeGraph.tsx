/**
 * 知识图谱可视化 (P4-5)
 *  - 节点: 设备 / 告警 / 工单 / 知识库 / 备件 / 工艺参数
 *  - 边: 告警→设备、告警→工单、工单→备件、工单→知识库、知识库→设备
 *  - 交互: 拖拽 / 缩放 / 选中高亮邻居 / 类别筛选
 *  - 渲染: 自实现力导向布局 + SVG (避免引入额外依赖)
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, Tag, Button, Tooltip, Switch, Space, Statistic, Drawer, Descriptions } from 'antd';
import { ZoomIn, ZoomOut, RotateCcw, Network } from 'lucide-react';
import type { Device, WorkOrder, AlertItem, KbDocument, SparePart } from '../types';

type NodeKind = 'device' | 'alert' | 'workorder' | 'kb' | 'part';
interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  meta?: Record<string, unknown>;
  x: number;
  y: number;
  vx: number;
  vy: number;
}
interface GraphEdge {
  from: string;
  to: string;
  relation: string;
}

interface Props {
  devices?: Device[];
  alerts?: AlertItem[];
  workOrders?: WorkOrder[];
  documents?: KbDocument[];
  parts?: SparePart[];
}

const KIND_META: Record<NodeKind, { color: string; bg: string; size: number; label: string; icon: string }> = {
  device:    { color: '#6366f1', bg: '#eef2ff', size: 22, label: '设备', icon: '⚙' },
  alert:     { color: '#ef4444', bg: '#fee2e2', size: 14, label: '告警', icon: '⚠' },
  workorder: { color: '#06b6d4', bg: '#cffafe', size: 18, label: '工单', icon: '📋' },
  kb:        { color: '#a855f7', bg: '#f3e8ff', size: 16, label: '知识库', icon: '📚' },
  part:      { color: '#f59e0b', bg: '#fef3c7', size: 14, label: '备件', icon: '🔧' },
};

const WIDTH = 920;
const HEIGHT = 560;

const KnowledgeGraph: React.FC<Props> = ({ devices, alerts, workOrders, documents, parts }) => {
  const [filter, setFilter] = useState<Record<NodeKind, boolean>>({
    device: true, alert: true, workorder: true, kb: true, part: true,
  });
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showLabels, setShowLabels] = useState(true);
  const [physicsOn, setPhysicsOn] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const rafRef = useRef<number | undefined>(undefined);
  const dragRef = useRef<{ id: string | null; offsetX: number; offsetY: number }>({ id: null, offsetX: 0, offsetY: 0 });

  // 一次性预生成随机偏移 (用于节点初始位置, 渲染期不能调用 Math.random)
  // 16 个 alert + 8 个 workorder + 6 个 part = 30 个, 留余量
  // useState 的 lazy initializer 仅在首次 mount 时执行, 等价于"生成一次随机数"
  const [randomOffsets] = useState<number[]>(() => {
    const arr: number[] = [];
    for (let i = 0; i < 32; i++) arr.push(Math.random());
    return arr;
  });

  // 构造节点 + 边 (deps 只用原始 props, body 内自带 undefined 兜底)
  const graphData = useMemo(() => {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    // 二次保险: 即使 props 是 undefined (旧版本调用方) 也不崩
    const D = devices ?? [];
    const A = alerts ?? [];
    const W = workOrders ?? [];
    const K = documents ?? [];
    const P = parts ?? [];
    D.slice(0, 12).forEach((d, i) => {
      nodes.push({
        id: `d-${d.id}`, kind: 'device', label: d.id,
        meta: { name: d.name, health: d.healthScore, status: d.status },
        x: WIDTH / 2 + Math.cos((i / 12) * Math.PI * 2) * 200,
        y: HEIGHT / 2 + Math.sin((i / 12) * Math.PI * 2) * 180,
        vx: 0, vy: 0,
      });
    });

    A.slice(0, 10).forEach((a, i) => {
      nodes.push({
        id: `a-${a.key}`, kind: 'alert', label: a.key || `告警${i + 1}`,
        meta: { level: a.level, message: a.message, time: a.time },
        x: WIDTH / 2 + (randomOffsets[i] - 0.5) * 600,
        y: HEIGHT / 2 + (randomOffsets[i + 10] - 0.5) * 400,
        vx: 0, vy: 0,
      });
      // 告警 → 设备
      const dev = D.find(d => d.name.includes(a.device) || a.device.includes(d.name));
      if (dev) edges.push({ from: `a-${a.key}`, to: `d-${dev.id}`, relation: '来自' });
    });

    W.slice(0, 8).forEach((w, i) => {
      const wid = w?.id ?? `gen-${randomOffsets[20 + i]}`;
      nodes.push({
        id: `w-${wid}`, kind: 'workorder', label: String(wid).split('-').slice(-1)[0] || '?',
        meta: { status: w?.status, priority: w?.priority, device: w?.device },
        x: WIDTH / 2 + (randomOffsets[20 + i] - 0.5) * 500,
        y: HEIGHT / 2 + (randomOffsets[20 + i + 4] - 0.5) * 350,
        vx: 0, vy: 0,
      });
      // 工单 → 设备
      const dev = D.find(d => d.name === w.device);
      if (dev) edges.push({ from: `w-${wid}`, to: `d-${dev.id}`, relation: '维修' });
      // 工单 → 知识库
      K.slice(0, 3).forEach(doc => {
        edges.push({ from: `w-${wid}`, to: `k-${doc.key}`, relation: '参考' });
      });
      // 工单 → 备件
      if (w.partsUsed) {
        w.partsUsed.forEach(p => {
          const part = P.find(pp => pp.partName.includes(p.partName) || p.partName.includes(pp.partName));
          if (part) edges.push({ from: `w-${wid}`, to: `p-${part.key}`, relation: '使用' });
        });
      }
    });

    K.slice(0, 8).forEach((d, i) => {
      const kkey = d?.key ?? `gen-${randomOffsets[28 + (i % 4)]}`;
      nodes.push({
        id: `k-${kkey}`, kind: 'kb', label: (d?.name ?? '?').slice(0, 14) + ((d?.name?.length ?? 0) > 14 ? '…' : ''),
        meta: { name: d?.name, category: d?.type },
        x: WIDTH / 2 + Math.cos((i / 8) * Math.PI * 2) * 280,
        y: HEIGHT / 2 + Math.sin((i / 8) * Math.PI * 2) * 220,
        vx: 0, vy: 0,
      });
    });

    P.slice(0, 6).forEach((p, i) => {
      const pkey = p?.key ?? `gen-${randomOffsets[28 + (i % 4)]}`;
      nodes.push({
        id: `p-${pkey}`, kind: 'part', label: (p?.partName ?? '?').slice(0, 10),
        meta: { status: p?.status, stock: p?.stock },
        x: WIDTH / 2 + (randomOffsets[(i * 2) % 32] - 0.5) * 500,
        y: HEIGHT / 2 + (randomOffsets[(i * 2 + 1) % 32] - 0.5) * 400,
        vx: 0, vy: 0,
      });
    });

    return { nodes, edges };
  }, [devices, alerts, workOrders, documents, parts, randomOffsets]);

  const { nodes, edges } = graphData;

  // 把构造好的 nodes 提升为 state, 供力导向迭代和渲染共用
  // 1) 首次 mount 用 nodes 初始化
  // 2) 当 nodes 变化时, 通过 ref 对比后再 setState (避免 React 19 新规则 "setState in effect")
  const [liveNodes, setLiveNodes] = useState<GraphNode[]>(nodes);
  // store-previous-value 模式: 仅在 prop 引用变化时同步到 state
  /* eslint-disable react-hooks/refs */
  const lastNodesRef = useRef<GraphNode[]>(nodes);
  if (lastNodesRef.current !== nodes) {
    lastNodesRef.current = nodes;
    setLiveNodes(nodes);
  }
  /* eslint-enable react-hooks/refs */

  // 力导向迭代
  useEffect(() => {
    if (!physicsOn) return;
    const step = () => {
      const cur = liveNodes;
      const visibleIds = new Set(cur.filter(n => filter[n.kind]).map(n => n.id));
      const nodeMap = new Map(cur.map(n => [n.id, n]));

      // 中心引力
      cur.forEach(n => {
        if (!visibleIds.has(n.id) || dragRef.current.id === n.id) return;
        const dx = WIDTH / 2 - n.x;
        const dy = HEIGHT / 2 - n.y;
        n.vx += dx * 0.0008;
        n.vy += dy * 0.0008;
      });

      // 排斥力
      for (let i = 0; i < cur.length; i++) {
        for (let j = i + 1; j < cur.length; j++) {
          const a = cur[i], b = cur[j];
          if (!visibleIds.has(a.id) || !visibleIds.has(b.id)) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy + 0.01;
          const d = Math.sqrt(d2);
          const f = 6000 / d2;
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx += fx; a.vy += fy;
          b.vx -= fx; b.vy -= fy;
        }
      }

      // 边的弹簧
      edges.forEach(e => {
        const a = nodeMap.get(e.from);
        const b = nodeMap.get(e.to);
        if (!a || !b || !visibleIds.has(a.id) || !visibleIds.has(b.id)) return;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy + 0.01);
        const target = 110;
        const f = (d - target) * 0.01;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        a.vx += fx; a.vy += fy;
        b.vx -= fx; b.vy -= fy;
      });

      // 阻尼 + 更新位置
      cur.forEach(n => {
        if (dragRef.current.id === n.id) return;
        n.vx *= 0.85; n.vy *= 0.85;
        n.x += n.vx; n.y += n.vy;
        n.x = Math.max(40, Math.min(WIDTH - 40, n.x));
        n.y = Math.max(40, Math.min(HEIGHT - 40, n.y));
      });

      // 触发重渲染 (clone 一份新引用)
      setLiveNodes(cur.map(n => ({ ...n })));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [physicsOn, filter, edges, liveNodes]);

  // 邻居查找
  const neighborMap = useMemo(() => {
    const m = new Map<string, Set<string>>();
    edges.forEach(e => {
      if (!m.has(e.from)) m.set(e.from, new Set());
      if (!m.has(e.to)) m.set(e.to, new Set());
      m.get(e.from)!.add(e.to);
      m.get(e.to)!.add(e.from);
    });
    return m;
  }, [edges]);

  const focusId = hover || selected;
  const highlighted = useMemo(() => {
    if (!focusId) return new Set<string>();
    const s = new Set<string>([focusId]);
    neighborMap.get(focusId)?.forEach(n => s.add(n));
    return s;
  }, [focusId, neighborMap]);

  // 可见节点/边 (使用 liveNodes 状态, 避免 render 期读 ref)
  const visibleNodes = useMemo(
    () => liveNodes.filter(n => filter[n.kind]),
    [liveNodes, filter]
  );
  const visibleEdges = useMemo(() => {
    const byId = new Map(liveNodes.map(n => [n.id, n]));
    return edges.filter(e => {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      return a && b && filter[a.kind] && filter[b.kind];
    });
  }, [liveNodes, edges, filter]);

  const handleMouseDown = (id: string, e: React.MouseEvent) => {
    dragRef.current = { id, offsetX: e.clientX, offsetY: e.clientY };
    setSelected(id);
    setIsDragging(true);
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragRef.current.id) {
      setLiveNodes(prev => {
        const arr = prev.map(n => ({ ...n }));
        const n = arr.find(nn => nn.id === dragRef.current.id);
        if (n) {
          n.x += (e.clientX - dragRef.current.offsetX) / zoom;
          n.y += (e.clientY - dragRef.current.offsetY) / zoom;
        }
        return arr;
      });
      dragRef.current.offsetX = e.clientX;
      dragRef.current.offsetY = e.clientY;
    }
  };
  const handleMouseUp = () => {
    dragRef.current = { id: null, offsetX: 0, offsetY: 0 };
    setIsDragging(false);
  };

  // 选中节点详情 (从 liveNodes 找, 避免 render 期读 ref)
  const selectedNode = useMemo(
    () => (selected ? liveNodes.find(n => n.id === selected) ?? null : null),
    [selected, liveNodes]
  );

  // 统计 (依赖原始 props 而非 ?? 表达式, 避免每次渲染 deps 变化)
  const stats = useMemo(() => ({
    devices: (devices ?? []).length,
    alerts: (alerts ?? []).length,
    workOrders: (workOrders ?? []).length,
    kb: (documents ?? []).length,
    parts: (parts ?? []).length,
    edges: edges.length,
  }), [devices, alerts, workOrders, documents, parts, edges.length]);

  return (
    <div className="space-y-3">
      {/* 顶部统计 + 工具栏 */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">设备</span>} value={stats.devices} valueStyle={{ fontSize: 16, color: KIND_META.device.color }} /></Card>
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">告警</span>} value={stats.alerts} valueStyle={{ fontSize: 16, color: KIND_META.alert.color }} /></Card>
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">工单</span>} value={stats.workOrders} valueStyle={{ fontSize: 16, color: KIND_META.workorder.color }} /></Card>
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">知识库</span>} value={stats.kb} valueStyle={{ fontSize: 16, color: KIND_META.kb.color }} /></Card>
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">备件</span>} value={stats.parts} valueStyle={{ fontSize: 16, color: KIND_META.part.color }} /></Card>
        <Card size="small" className="!rounded-lg"><Statistic title={<span className="text-xs">关联</span>} value={stats.edges} valueStyle={{ fontSize: 16, color: '#64748b' }} suffix="边" /></Card>
      </div>

      <Card size="small" className="!rounded-xl">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Network size={16} className="text-primary" />
            <span className="font-bold text-slate-800">运维知识图谱</span>
            <Tag color="purple">GenAI 推理增强</Tag>
          </div>
          <Space>
            {(['device', 'alert', 'workorder', 'kb', 'part'] as NodeKind[]).map(k => (
              <Tag.CheckableTag
                key={k}
                checked={filter[k]}
                onChange={(c) => setFilter(f => ({ ...f, [k]: c }))}
                style={{ borderColor: KIND_META[k].color, color: filter[k] ? KIND_META[k].color : '#94a3b8' }}
              >
                <span className="mr-1">{KIND_META[k].icon}</span>{KIND_META[k].label}
              </Tag.CheckableTag>
            ))}
            <span className="text-slate-300">|</span>
            <Tooltip title="显示标签"><Switch size="small" checked={showLabels} onChange={setShowLabels} checkedChildren="标签" unCheckedChildren="标签" /></Tooltip>
            <Tooltip title="力学布局"><Switch size="small" checked={physicsOn} onChange={setPhysicsOn} checkedChildren="物理" unCheckedChildren="物理" /></Tooltip>
            <Button size="small" icon={<ZoomIn size={12}/>} onClick={() => setZoom(z => Math.min(2, z + 0.1))} />
            <Button size="small" icon={<ZoomOut size={12}/>} onClick={() => setZoom(z => Math.max(0.4, z - 0.1))} />
            <Button size="small" icon={<RotateCcw size={12}/>} onClick={() => {
              // 使用 randomOffsets 中未消费的 12~20 段, 避免再次调用 Math.random (onClick 内随机数原本是允许的, 但保持代码一致)
              setLiveNodes(prev => prev.map((n, i) => ({
                ...n,
                x: WIDTH / 2 + (randomOffsets[12 + (i % 8)] - 0.5) * 400,
                y: HEIGHT / 2 + (randomOffsets[12 + (i % 8) + 4] - 0.5) * 300,
                vx: 0, vy: 0,
              })));
            }} />
          </Space>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden bg-gradient-to-br from-slate-50 to-white">
          <svg
            width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{ cursor: isDragging ? 'grabbing' : 'default' }}
          >
            <defs>
              {(Object.keys(KIND_META) as NodeKind[]).map(k => (
                <radialGradient key={k} id={`grad-${k}`}>
                  <stop offset="0%" stopColor={KIND_META[k].color} stopOpacity="0.9" />
                  <stop offset="100%" stopColor={KIND_META[k].color} stopOpacity="0.5" />
                </radialGradient>
              ))}
              <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
              </marker>
            </defs>

            <g transform={`scale(${zoom}) translate(${(WIDTH * (1 - zoom)) / 2 / zoom}, ${(HEIGHT * (1 - zoom)) / 2 / zoom})`}>
              {/* 边 */}
              {visibleEdges.map((e, i) => {
                const a = liveNodes.find(n => n.id === e.from);
                const b = liveNodes.find(n => n.id === e.to);
                if (!a || !b) return null;
                const isFocused = focusId && (focusId === a.id || focusId === b.id);
                const opacity = focusId ? (isFocused ? 0.7 : 0.06) : 0.3;
                return (
                  <g key={i} opacity={opacity}>
                    <line
                      x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                      stroke="#94a3b8" strokeWidth={isFocused ? 1.8 : 0.8}
                      markerEnd="url(#arrow)"
                    />
                    {showLabels && (
                      <text
                        x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 2}
                        fontSize="9" fill="#64748b" textAnchor="middle"
                      >
                        {e.relation}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 节点 */}
              {visibleNodes.map(n => {
                const meta = KIND_META[n.kind];
                const isHighlighted = highlighted.has(n.id);
                const dimmed = focusId && !isHighlighted;
                return (
                  <g
                    key={n.id}
                    onMouseEnter={() => setHover(n.id)}
                    onMouseLeave={() => setHover(null)}
                    onMouseDown={(e) => handleMouseDown(n.id, e)}
                    style={{ cursor: 'grab' }}
                    opacity={dimmed ? 0.25 : 1}
                  >
                    <circle
                      cx={n.x} cy={n.y} r={meta.size}
                      fill={`url(#grad-${n.kind})`}
                      stroke={isHighlighted ? meta.color : '#fff'}
                      strokeWidth={isHighlighted ? 3 : 2}
                    />
                    <text
                      x={n.x} y={n.y + 4} fontSize="12" textAnchor="middle"
                      fill="#fff" style={{ pointerEvents: 'none' }}
                    >{meta.icon}</text>
                    {showLabels && (
                      <text
                        x={n.x} y={n.y + meta.size + 12}
                        fontSize="10" textAnchor="middle"
                        fill={isHighlighted ? meta.color : '#475569'}
                        fontWeight={isHighlighted ? 'bold' : 'normal'}
                        style={{ pointerEvents: 'none' }}
                      >{n.label}</text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        <div className="mt-2 text-xs text-slate-500 flex items-center gap-3 flex-wrap">
          <span>💡 提示: 拖拽节点重新排列 · 滚轮可用 Ctrl+/- · 鼠标悬停查看邻居高亮 · 点击锁定详情</span>
        </div>
      </Card>

      {/* 选中节点详情 */}
      <Drawer
        open={!!selectedNode}
        onClose={() => setSelected(null)}
        title={selectedNode ? `${KIND_META[selectedNode.kind].label} · ${selectedNode.label}` : ''}
        styles={{ wrapper: { width: 420 } }}
      >
        {selectedNode && (
          <div className="space-y-3">
            <Descriptions size="small" column={1} bordered>
              {Object.entries(selectedNode.meta || {}).map(([k, v]) => (
                <Descriptions.Item label={k} key={k}>{String(v ?? '-')}</Descriptions.Item>
              ))}
            </Descriptions>
            <div>
              <div className="text-xs text-slate-500 mb-1.5">邻居节点 ({neighborMap.get(selectedNode.id)?.size || 0})</div>
              <div className="space-y-1">
                {[...(neighborMap.get(selectedNode.id) || [])].slice(0, 8).map(nid => {
                  const n = liveNodes.find(x => x.id === nid);
                  if (!n) return null;
                  const m = KIND_META[n.kind];
                  return (
                    <div key={nid}
                      className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-50 cursor-pointer"
                      onClick={() => setSelected(nid)}
                    >
                      <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs" style={{ background: m.bg, color: m.color }}>{m.icon}</div>
                      <span className="text-sm text-slate-700 flex-1">{n.label}</span>
                      <Tag color={m.color} className="!text-[10px] !m-0">{m.label}</Tag>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default KnowledgeGraph;
