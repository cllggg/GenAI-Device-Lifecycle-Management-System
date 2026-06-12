/**
 * 真实 glTF / GLB 设备模型加载器
 * 用于 DeviceTwin 中的"真机模型"分支 (P0-3)
 * - 默认从 /models/cnc-machine.glb 异步加载
 * - 加载失败或文件不存在时,回退到 primitive 组合 (Cylinder/Box)
 * - 通过缓存 + 简单 LRU 避免重复 fetch
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
// modelCache 抽到 ./modelCache, 供 preloadMachineModel / resetModelCache 复用

export interface MachineModelProps {
  selectedPart: string | null;
  /**
   * 部件告警图
   *  - 布尔: true → critical (视觉红), false → ok (绿)
   *  - 字符串: ok | warning | critical
   */
  partWarnings: Record<string, boolean | 'warning' | 'critical' | 'ok'>;
  isCritical: boolean;
  position?: [number, number, number];
  scale?: number | [number, number, number];
}

const FALLBACK_PARTS: { name: string; geom: THREE.BufferGeometry; pos: [number, number, number]; size: [number, number, number] }[] = [
  { name: '主轴', geom: new THREE.CylinderGeometry(0.4, 0.4, 1.6, 24), pos: [0, 1.4, 0], size: [1, 1, 1] },
  { name: '床身', geom: new THREE.BoxGeometry(2.2, 0.6, 1.2), pos: [0, 0.3, 0], size: [1, 1, 1] },
  { name: '工作台', geom: new THREE.BoxGeometry(1.6, 0.2, 0.9), pos: [0, 0.7, 0], size: [1, 1, 1] },
  { name: '刀库', geom: new THREE.CylinderGeometry(0.3, 0.3, 0.5, 12), pos: [-0.9, 0.7, 0], size: [1, 1, 1] },
  { name: '防护门', geom: new THREE.BoxGeometry(1.5, 1.4, 0.05), pos: [0, 1.1, 0.62], size: [1, 1, 1] },
];

const STATUS_COLORS = {
  ok: '#10B981',
  warning: '#F59E0B',
  critical: '#EF4444',
};

/**
 * 加载真实 GLB 模型; 失败/未配置时回退到 primitive。
 */
export const MachineModel: React.FC<MachineModelProps> = ({
  selectedPart,
  partWarnings,
  isCritical,
  position = [0, 0, 0],
  scale = 1,
}) => {
  const modelUrl = '/models/cnc-machine.glb';
  const [useRealModel, setUseRealModel] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  // 检测文件是否可达
  useEffect(() => {
    let cancelled = false;
    fetch(modelUrl, { method: 'HEAD' })
      .then(r => { if (!cancelled && r.ok) setUseRealModel(true); })
      .catch(() => { /* ignore */ });
    return () => { cancelled = true; };
  }, []);

  // 缓慢自转 (仅在 critical 时强调,否则使用)
  useFrame((_state, delta) => {
    if (groupRef.current && isCritical) {
      groupRef.current.rotation.y += delta * 0.15;
    }
  });

  const scaleArr: [number, number, number] = useMemo(() => {
    return Array.isArray(scale) ? scale : [scale, scale, scale];
  }, [scale]);

  if (useRealModel) {
    return <RealGlbModel url={modelUrl} ref={groupRef} position={position} scale={scaleArr} />;
  }
  return <PrimitiveFallback selectedPart={selectedPart} partWarnings={partWarnings} ref={groupRef} position={position} scale={scaleArr} />;
};

interface RealGlbModelProps {
  url: string;
  position: [number, number, number];
  scale: [number, number, number];
}
const RealGlbModel = React.forwardRef<THREE.Group, RealGlbModelProps>(({ url, position, scale }, ref) => {
  const gltf = useGLTF(url) as unknown as { scene: THREE.Group };
  return <primitive ref={ref} object={gltf.scene} position={position} scale={scale} />;
});
RealGlbModel.displayName = 'RealGlbModel';

interface FallbackProps {
  selectedPart: string | null;
  partWarnings: Record<string, boolean | 'warning' | 'critical' | 'ok'>;
  position: [number, number, number];
  scale: [number, number, number];
}
const PrimitiveFallback = React.forwardRef<THREE.Group, FallbackProps>(({ selectedPart, partWarnings, position, scale }, ref) => {
  return (
    <group ref={ref} position={position} scale={scale}>
      {FALLBACK_PARTS.map(p => {
        const raw = partWarnings[p.name] ?? 'ok';
        const status: 'ok' | 'warning' | 'critical' =
          raw === true ? 'critical' : raw === false ? 'ok' : raw;
        const color = STATUS_COLORS[status];
        const isSelected = selectedPart === p.name;
        return (
          <mesh key={p.name} position={p.pos} castShadow receiveShadow>
            <primitive object={p.geom} attach="geometry" />
            <meshStandardMaterial
              color={color}
              emissive={isSelected ? color : (status === 'critical' ? color : '#000')}
              emissiveIntensity={isSelected ? 0.6 : status === 'critical' ? 0.4 : 0}
              metalness={0.4}
              roughness={0.5}
              transparent
              opacity={isSelected ? 1 : 0.95}
            />
          </mesh>
        );
      })}
    </group>
  );
});
PrimitiveFallback.displayName = 'PrimitiveFallback';

export default MachineModel;
