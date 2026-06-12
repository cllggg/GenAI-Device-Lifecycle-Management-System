/**
 * GLTF 模型的加载/缓存工具 (从 MachineModel 抽离, 让组件文件只剩 component export)
 */
import { useGLTF } from '@react-three/drei';
import type * as THREE from 'three';

interface CacheEntry {
  scene: THREE.Group;
  loadedAt: number;
}
export const modelCache = new Map<string, CacheEntry>();

export function preloadMachineModel(url: string): void {
  if (modelCache.has(url)) return;
  useGLTF.preload(url);
  // 模拟预热: 立即 fetch
  fetch(url, { method: 'HEAD' }).catch(() => {
    // 文件不存在时静默忽略, 走 fallback
  });
}

export function resetModelCache(): void {
  modelCache.clear();
  // drei 内部缓存清理 (useGLTF.cache 是内部实现, 走类型断言)
  const gltf = useGLTF as unknown as { cache?: { clear?: () => void } };
  gltf.cache?.clear?.();
}
