/**
 * Step 2.1: 资产层级树 (hierarchyTree) - 纯函数操作
 *
 * 把 store 里的 4 个 addNode/updateNode/deleteNode/moveNode 抽出.
 * 全部是对 AssetNode[] 的递归操作, 跟 React/reducer 解耦.
 */
import type { AssetNode, NodeType } from '../types';

// ============== 内部工具 ==============

function mapTree(nodes: AssetNode[], fn: (n: AssetNode) => AssetNode): AssetNode[] {
  return nodes.map((n) => {
    const next = fn(n);
    return next.children ? { ...next, children: mapTree(next.children, fn) } : next;
  });
}

function findNode(nodes: AssetNode[], key: string): AssetNode | null {
  for (const n of nodes) {
    if (n.key === key) return n;
    if (n.children) {
      const r = findNode(n.children, key);
      if (r) return r;
    }
  }
  return null;
}

function flatten(nodes: AssetNode[]): AssetNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children || [])]);
}

// ============== 公开 API ==============

/** 在 parentKey 下追加节点; parentKey=null 表示追加到根 */
export function addNode(tree: AssetNode[], parentKey: string | null, node: AssetNode): AssetNode[] {
  if (!parentKey) {
    return [...tree, { ...node, children: node.children || [] }];
  }
  return mapTree(tree, (n) =>
    n.key === parentKey
      ? { ...n, children: [...(n.children || []), { ...node, children: node.children || [] }] }
      : n,
  );
}

/** 递归更新匹配 key 的节点 */
export function updateNode(tree: AssetNode[], key: string, patch: Partial<AssetNode>): AssetNode[] {
  return mapTree(tree, (n) => (n.key === key ? { ...n, ...patch } : n));
}

/** 递归删除匹配 key 的节点 */
export function deleteNode(tree: AssetNode[], key: string): AssetNode[] {
  return tree
    .filter((n) => n.key !== key)
    .map((n) => (n.children ? { ...n, children: deleteNode(n.children, key) } : n));
}

// ============== 移动 (move): 复杂, 拆出校验 + 执行 ==============

const VALID_PARENT_TYPES: Record<NodeType, NodeType[]> = {
  workshop: ['line', 'category', 'device'],
  line: ['category', 'device'],
  category: ['device'],
  device: [],
};

const ROOT_ALLOWED_TYPES: NodeType[] = ['workshop', 'line'];

export interface MoveValidation {
  ok: boolean;
  reason?: 'NOT_FOUND' | 'SELF' | 'CYCLE' | 'TYPE_MISMATCH';
}

/** 校验移动是否合法 (不修改 tree) */
export function validateMove(tree: AssetNode[], sourceKey: string, targetParentKey: string | null): MoveValidation {
  const flat = flatten(tree);
  const source = flat.find((n) => n.key === sourceKey);
  if (!source) return { ok: false, reason: 'NOT_FOUND' };
  if (sourceKey === targetParentKey) return { ok: false, reason: 'SELF' };

  if (targetParentKey) {
    // 不能拖到自己后代下 (会成环)
    const targetParent = findNode(tree, targetParentKey);
    if (!targetParent) return { ok: false, reason: 'NOT_FOUND' };
    // 检循环: targetParent 在 sourceKey 的子树中
    //  (即 sourceKey 是 targetParent 的祖先)
    const sourceNode = findNode(tree, sourceKey)!;
    const stack: AssetNode[] = [sourceNode];
    while (stack.length) {
      const cur = stack.pop()!;
      if (cur.key === targetParentKey) return { ok: false, reason: 'CYCLE' };
      if (cur.children) stack.push(...cur.children);
    }
    // 类型匹配
    const allowed = VALID_PARENT_TYPES[targetParent.type] || [];
    if (!allowed.includes(source.type)) return { ok: false, reason: 'TYPE_MISMATCH' };
  } else {
    // 移到根: 只允许 workshop / line
    if (!ROOT_ALLOWED_TYPES.includes(source.type)) return { ok: false, reason: 'TYPE_MISMATCH' };
  }

  return { ok: true };
}

/** 从树中摘出 sourceKey 节点 (返回 [新树, 摘出的节点|null]) */
function extract(tree: AssetNode[], sourceKey: string): [AssetNode[], AssetNode | null] {
  const holder: { value: AssetNode | null } = { value: null };
  const out = extractInto(tree, sourceKey, holder);
  return [out, holder.value];
}

function extractInto(
  tree: AssetNode[],
  sourceKey: string,
  holder: { value: AssetNode | null },
): AssetNode[] {
  const out: AssetNode[] = [];
  for (const n of tree) {
    if (n.key === sourceKey) {
      holder.value = n;
    } else {
      out.push(n.children ? { ...n, children: extractInto(n.children, sourceKey, holder) } : n);
    }
  }
  return out;
}

/** 插入到指定父节点下; parentKey=null 表示追加到根 */
function insertInto(tree: AssetNode[], parentKey: string | null, node: AssetNode): AssetNode[] {
  if (!parentKey) return [...tree, node];
  return mapTree(tree, (n) =>
    n.key === parentKey
      ? { ...n, children: [...(n.children || []), node] }
      : n,
  );
}

/** 执行移动: 校验失败返回原 tree, 成功返回新 tree */
export function moveNode(tree: AssetNode[], sourceKey: string, targetParentKey: string | null): AssetNode[] {
  const v = validateMove(tree, sourceKey, targetParentKey);
  if (!v.ok) return tree;

  const [extracted, moved] = extract(tree, sourceKey);
  if (!moved) return tree;
  const movedWithParent: AssetNode = { ...moved, parentKey: targetParentKey || undefined };
  return insertInto(extracted, targetParentKey, movedWithParent);
}
