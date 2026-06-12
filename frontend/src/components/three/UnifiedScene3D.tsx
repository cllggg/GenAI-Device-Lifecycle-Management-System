/**
 * P6-1 统一 3D 车间看板 (合并 PlantFloor3D + WorkshopScene)
 *  - 三个维度可切换: 健康分 / 运行状态 / 告警级别
 *  - 共享相机、光照、地面、HUD 覆盖层
 *  - 设备点击 → 详情页
 *  - 拖拽旋转 / 滚轮缩放
 */
import React, { useMemo, useRef, useState, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Sparkles, Stars, Grid, Html } from '@react-three/drei';
import * as THREE from 'three';
import { useNavigate } from 'react-router-dom';
import { useHierarchy, useDevices, useAlerts } from '../../store/selectors';
import type { AssetNode, Device, DeviceStatus } from '../../types';

/** 三种可视化维度 */
export type Scene3DDimension = 'health' | 'status' | 'alerts';

const DIMENSION_LABEL: Record<Scene3DDimension, string> = {
  health: '健康分',
  status: '运行状态',
  alerts: '告警级别',
};

const DIMENSION_DESC: Record<Scene3DDimension, string> = {
  health: '按设备健康分 0-100 着色',
  status: '按 running / warning / stopped / maintenance 着色',
  alerts: '突出显示 active 告警设备',
};

/** 健康分 → 颜色 (4 档) */
function colorByHealth(score: number): string {
  if (score >= 80) return '#10b981';
  if (score >= 60) return '#f59e0b';
  if (score >= 40) return '#f97316';
  return '#ef4444';
}

/** 状态 → 颜色 (4 态) */
const STATUS_COLOR: Record<DeviceStatus, string> = {
  running: '#22c55e',
  warning: '#f59e0b',
  stopped: '#ef4444',
  maintenance: '#3b82f6',
};

/** 告警维度: 是否有 active 告警 */
function colorByAlerts(hasAlert: boolean, score: number): string {
  if (hasAlert) return '#ef4444';
  return colorByHealth(score);
}

/** 把资产层级扁平化为 (key, title, level, parentKey) */
function flatten(node: AssetNode, level = 0, parentKey: string | null = null): Array<AssetNode & { level: number; parentKey: string }> {
  return [
    { ...node, level, parentKey: parentKey ?? node.parentKey ?? '' },
    ...(node.children || []).flatMap(c => flatten(c, level + 1, node.key)),
  ];
}

/** 设备在 3D 空间内的位置信息 */
interface LaidOutDevice {
  key: string;
  device: Device;
  x: number;
  z: number;
  alert: boolean;
}

/** 缓慢绕场旋转的相机 (替代静态 + autoRotate) */
const CameraRig: React.FC = () => {
  useFrame((state) => {
    const t = state.clock.elapsedTime * 0.08;
    state.camera.position.x = Math.sin(t) * 22;
    state.camera.position.z = Math.cos(t) * 22;
    state.camera.position.y = 12 + Math.sin(t * 0.5) * 1.5;
    state.camera.lookAt(0, 1, 0);
  });
  return null;
};

/** 单个设备方块 (P6-1: 同时支持 3 种维度) */
const DeviceCube: React.FC<{
  x: number;
  z: number;
  device: Device;
  hovered: boolean;
  alert: boolean;
  dimension: Scene3DDimension;
  hasActiveAlert: boolean;
  onClick: () => void;
  onHover: (h: boolean) => void;
}> = ({ x, z, device, hovered, alert, dimension, hasActiveAlert, onClick, onHover }) => {
  const ref = useRef<THREE.Mesh>(null!);
  const color = useMemo(() => {
    if (dimension === 'health') return colorByHealth(device.healthScore);
    if (dimension === 'status') return STATUS_COLOR[device.status];
    return colorByAlerts(hasActiveAlert, device.healthScore);
  }, [dimension, device, hasActiveAlert]);

  const baseY = 0.6;
  useFrame((state) => {
    if (ref.current) {
      const t = state.clock.elapsedTime;
      // 告警 / 停机 设备上下浮动 + 旋转
      const isAnomaly = alert || device.status === 'stopped' || hasActiveAlert;
      ref.current.position.y = baseY + (isAnomaly ? 0.18 + Math.sin(t * 1.8) * 0.05 : Math.sin(t * 0.5 + x + z) * 0.02);
      ref.current.rotation.y = Math.sin(t * 0.4 + x) * 0.05;
    }
  });

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={ref}
        onClick={onClick}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { onHover(false); document.body.style.cursor = 'default'; }}
        scale={hovered ? 1.15 : 1}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={alert || hasActiveAlert ? 0.8 : 0.2}
          metalness={0.4}
          roughness={0.4}
        />
      </mesh>
      {/* 异常光晕 */}
      {(alert || hasActiveAlert) && (
        <mesh position={[0, baseY, 0]}>
          <sphereGeometry args={[0.9, 16, 16]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.18} />
        </mesh>
      )}
      {/* Hover 标签 */}
      {hovered && (
        <Html distanceFactor={10} position={[0, 1.3, 0]} center>
          <div className="bg-slate-900/90 text-white text-xs px-2 py-1 rounded shadow-lg whitespace-nowrap border border-slate-700">
            <div className="font-bold">{device.name}</div>
            <div className="text-slate-300">
              健康 {device.healthScore} · 状态 {device.status}
              {hasActiveAlert && <span className="text-red-400"> · 有告警</span>}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
};

/** 场景内容: 灯光 + 地板 + 设备布局 */
const Scene3DContent: React.FC<{ dimension: Scene3DDimension; hasActiveAlertFor: (id: string) => boolean }> = ({
  dimension,
  hasActiveAlertFor,
}) => {
  const navigate = useNavigate();
  const hierarchy = useHierarchy();
  const devices = useDevices();
  const [hover, setHover] = useState<string | null>(null);

  // 找到根节点 → 扁平化层级
  const root = hierarchy.find(n => !n.parentKey) || hierarchy[0];
  const flat = useMemo(() => (root ? flatten(root) : []), [root]);
  const deviceMap = useMemo(() => new Map(devices.map(d => [d.name, d])), [devices]);

  // 按车间 → 产线 分组铺设备
  const lines = useMemo(() => {
    const result: Array<{ lineKey: string; lineName: string; workshop: string; x: number; z: number; items: LaidOutDevice[] }> = [];
    const workshops = flat.filter(n => n.level === 1);
    workshops.forEach((ws, wi) => {
      const wsX = (wi - (workshops.length - 1) / 2) * 16;
      const lineNodes = flat.filter(n => n.level === 2 && n.parentKey === ws.key);
      lineNodes.forEach((line, li) => {
        const lz = (li - (lineNodes.length - 1) / 2) * 8;
        const items: LaidOutDevice[] = [];
        const childDevices = flat.filter(n => n.level >= 3 && n.parentKey === line.key);
        childDevices.forEach((d, di) => {
          const dev = deviceMap.get(d.title) || deviceMap.get(d.title.split('-')[0]);
          if (dev) {
            const col = di % 4;
            const row = Math.floor(di / 4);
            items.push({
              key: d.key,
              device: dev,
              x: (col - 1.5) * 1.6,
              z: row * 1.6,
              alert: dev.healthScore < 60,
            });
          }
        });
        result.push({ lineKey: line.key, lineName: line.title, workshop: ws.title, x: wsX, z: lz, items });
      });
    });
    return result;
  }, [flat, deviceMap]);

  return (
    <>
      {/* 灯光 */}
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 15, 10]} intensity={1} color="#ffffff" />
      <pointLight position={[-10, 8, -10]} intensity={0.6} color="#3b82f6" />
      <directionalLight position={[0, 20, 0]} intensity={0.4} />

      {/* 星空 + 地板 */}
      <Stars radius={120} depth={50} count={1500} factor={4} fade speed={0.5} />
      <Grid
        args={[80, 80]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#334155"
        sectionSize={5}
        sectionThickness={1.2}
        sectionColor="#475569"
        fadeDistance={50}
        fadeStrength={1.5}
        position={[0, -0.01, 0]}
        infiniteGrid
      />

      <CameraRig />

      {lines.map(line => (
        <group key={line.lineKey} position={[line.x, 0, line.z]}>
          {/* 产线底座 */}
          <mesh position={[0, 0.05, 0]} receiveShadow>
            <boxGeometry args={[7.5, 0.1, 6.5]} />
            <meshStandardMaterial color="#1e293b" opacity={0.6} transparent />
          </mesh>
          {/* 产线名 */}
          <Text
            position={[0, 0.4, 3.3]}
            fontSize={0.32}
            color="#94a3b8"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.01}
            outlineColor="#0f172a"
          >
            {`${line.workshop} · ${line.lineName}`}
          </Text>
          {line.items.map(item => (
            <DeviceCube
              key={item.key}
              x={item.x}
              z={item.z}
              device={item.device}
              alert={item.alert}
              hovered={hover === item.key}
              dimension={dimension}
              hasActiveAlert={hasActiveAlertFor(item.device.id)}
              onClick={() => navigate(`/devices/${item.device.id}`)}
              onHover={(h) => setHover(h ? item.key : null)}
            />
          ))}
        </group>
      ))}

      <Sparkles count={40} scale={[60, 8, 60]} size={1.5} speed={0.3} color="#60a5fa" opacity={0.4} />
    </>
  );
};

/** 图例条目 */
const Legend: React.FC<{ dimension: Scene3DDimension }> = ({ dimension }) => {
  if (dimension === 'health') {
    return (
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-emerald-500"></span>健康 ≥ 80</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-amber-500"></span>关注 ≥ 60</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-orange-500"></span>警告 ≥ 40</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-red-500"></span>危险 &lt; 40</div>
      </div>
    );
  }
  if (dimension === 'status') {
    return (
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-green-500"></span>运行中</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-amber-500"></span>告警</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-red-500"></span>停机</div>
        <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-blue-500"></span>维保</div>
      </div>
    );
  }
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-red-500"></span>有活跃告警</div>
      <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-emerald-500"></span>正常</div>
    </div>
  );
};

const UnifiedScene3D: React.FC = () => {
  const [dimension, setDimension] = useState<Scene3DDimension>('health');
  const devices = useDevices();
  const alerts = useAlerts();
  // 设备名列表 → 是否有 active 告警
  const alertSet = useMemo(() => {
    const activeDevices = new Set<string>();
    alerts.forEach((a) => {
      if (a.level === 'critical' || a.level === 'warning') {
        if (a.device) activeDevices.add(a.device);
      }
    });
    return activeDevices;
  }, [alerts]);

  const hasActiveAlertFor = React.useCallback(
    (id: string) => alertSet.has(id),
    [alertSet]
  );

  return (
    <div
      className="w-full h-[560px] rounded-xl overflow-hidden border border-slate-200 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 relative"
      role="region"
      aria-label="车间 3D 全景看板"
    >
      <Canvas shadows camera={{ position: [22, 12, 22], fov: 50 }} dpr={[1, 2]}>
        <Suspense fallback={null}>
          <Scene3DContent dimension={dimension} hasActiveAlertFor={hasActiveAlertFor} />
        </Suspense>
        <OrbitControls
          enablePan
          enableZoom
          minDistance={8}
          maxDistance={50}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.2}
          autoRotate
          autoRotateSpeed={0.6}
        />
      </Canvas>

      {/* 维度切换 Tab */}
      <div
        className="absolute top-3 left-3 z-20 flex gap-1 bg-slate-900/70 backdrop-blur rounded-lg border border-slate-700 p-1"
        role="tablist"
        aria-label="3D 看板维度切换"
      >
        {(Object.keys(DIMENSION_LABEL) as Scene3DDimension[]).map(d => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={dimension === d}
            onClick={() => setDimension(d)}
            className={`px-3 py-1 text-xs rounded transition-colors ${
              dimension === d
                ? 'bg-cyan-500 text-white font-medium'
                : 'text-slate-300 hover:bg-slate-700/60'
            }`}
          >
            {DIMENSION_LABEL[d]}
          </button>
        ))}
      </div>

      {/* 图例 */}
      <div
        className="absolute top-14 left-3 bg-slate-900/70 backdrop-blur text-white text-xs px-3 py-2 rounded-lg border border-slate-700 z-10"
        aria-label="图例"
      >
        <div className="font-bold mb-1 text-slate-200">{DIMENSION_LABEL[dimension]}图例</div>
        <Legend dimension={dimension} />
      </div>

      {/* 标题 + 在线统计 */}
      <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
        <div className="bg-slate-900/70 backdrop-blur text-white text-xs px-3 py-2 rounded-lg border border-slate-700">
          <div className="font-bold">车间 3D 全景</div>
          <div className="text-slate-400">{DIMENSION_DESC[dimension]}</div>
        </div>
        <div className="flex gap-2">
          <div className="bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded border border-cyan-500/30 text-white text-[10px] flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            在线 <span className="text-green-400 font-bold">{devices.filter(d => d.status === 'running').length}</span>/{devices.length}
          </div>
          <div className="bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded border border-amber-500/30 text-white text-[10px] flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            告警 <span className="text-amber-400 font-bold">{devices.filter(d => d.status === 'warning').length}</span>
          </div>
          <div className="bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded border border-red-500/30 text-white text-[10px] flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            停机 <span className="text-red-400 font-bold">{devices.filter(d => d.status === 'stopped').length}</span>
          </div>
        </div>
      </div>

      {/* 操作提示 */}
      <div className="absolute bottom-3 left-3 text-[10px] text-slate-400 z-10 pointer-events-none">
        拖拽旋转 · 滚轮缩放 · 点击设备跳转详情
      </div>
    </div>
  );
};

export default UnifiedScene3D;
