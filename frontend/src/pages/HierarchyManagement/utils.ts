import type { DataNode } from 'antd/es/tree';
import type { AssetNode } from '../../types';

/** 扩展 DataNode 加入 meta 字段（存放 AssetNode 引用） */
export type TreeNode = DataNode & { meta: AssetNode };

/** 把整棵资产树拍平，方便按 key 查找 */
export function flatten(nodes: AssetNode[] | undefined): AssetNode[] {
  if (!nodes) return [];
  return nodes.flatMap(n => [n, ...flatten(n.children)]);
}

/** 找出从根到目标节点的完整路径（用于面包屑） */
export function findPath(
  nodes: AssetNode[] | undefined,
  key: string,
  trail: AssetNode[] = [],
): AssetNode[] | null {
  if (!nodes) return null;
  for (const n of nodes) {
    const cur = [...trail, n];
    if (n.key === key) return cur;
    const r = findPath(n.children, key, cur);
    if (r) return r;
  }
  return null;
}

/** 收集整棵树上所有 type=device 的节点 key（用于判断"是否已归位"） */
export function collectDeviceKeys(nodes: AssetNode[] | undefined): Set<string> {
  const out = new Set<string>();
  const walk = (arr: AssetNode[] | undefined) => {
    if (!arr) return;
    for (const n of arr) {
      if (n.type === 'device') out.add(n.key);
      walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

/** 把 AssetNode[] 转成 AntD Tree 所需的 DataNode[] */
export function toTreeData(nodes: AssetNode[] | undefined, expandedKeys: string[]): TreeNode[] {
  if (!nodes) return [];
  return nodes.map(n => ({
    key: n.key,
    title: n.title,
    children: toTreeData(n.children, expandedKeys),
    meta: n,
    expanded: expandedKeys.includes(n.key),
  }));
}
