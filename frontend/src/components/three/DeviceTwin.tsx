import { useRef, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { Device } from '../../types';
import MachineModel from './MachineModel';
import { PART_NAMES, PART_HEALTH } from './partConfig';

/**
 * 根据设备健康维度判断每个部件的"故障态"。
 * 健康分 < 60 → 视为严重告警；60-80 → 预警；> 80 → 正常。
 * 维度名 → 3D 部件 key 的映射 (spindle/servo/lubrication/electrical/hydraulics)。
 */
function derivePartWarnings(dims?: { spindle: number; servo: number; hydraulics: number; lubrication: number; electrical: number }): Record<string, boolean> {
  if (!dims) return { spindle: false, motor: false, controller: false, table: false };
  return {
    spindle: dims.spindle < 80,
    motor: dims.servo < 80,
    controller: dims.electrical < 80,
    table: dims.hydraulics < 80 || dims.lubrication < 80,
  };
}

// ---------- 主轴单元 (可点击) ----------
function SpindleUnit({ selected, onClick, healthScore, alarm }: {
  selected: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  healthScore: number;
  alarm: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null!);
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  const healthColor = healthScore >= 80 ? '#22c55e' : healthScore >= 60 ? '#f59e0b' : '#ef4444';
  const alarmColor = '#ef4444';

  // 呼吸闪烁：故障部件自动发出红色脉冲
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (alarm) {
      const intensity = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4));
      if (matRef.current) {
        matRef.current.emissiveIntensity = selected ? 0.6 + intensity : intensity;
        matRef.current.emissive.set(alarmColor);
      }
      if (ringRef.current) {
        const s = 1 + 0.18 * Math.sin(t * 4);
        ringRef.current.scale.set(s, s, s);
        (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4));
      }
    } else if (selected && matRef.current) {
      matRef.current.emissiveIntensity = 0.6;
      matRef.current.emissive.set(healthColor);
    }
  });

  return (
    <group ref={groupRef} position={[0, 1.2, -0.5]}>
      {/* 主轴电机外壳 */}
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.26, 0.8, 16]} />
        <meshStandardMaterial
          color="#475569"
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>
      {/* 主轴本体 */}
      <mesh
        position={[0, -0.1, 0]}
        onClick={onClick}
        castShadow
      >
        <cylinderGeometry args={[0.12, 0.15, 0.7, 16]} />
        <meshStandardMaterial
          ref={matRef}
          color={selected ? healthColor : alarm ? alarmColor : '#64748b'}
          emissive={alarm ? alarmColor : selected ? healthColor : '#000'}
          emissiveIntensity={selected ? 0.6 : 0}
          metalness={0.7}
          roughness={0.25}
        />
      </mesh>
      {/* 刀柄 */}
      <mesh position={[0, -0.55, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 0.2, 8]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
      </mesh>
      {/* 刀具 */}
      <mesh position={[0, -0.7, 0]}>
        <cylinderGeometry args={[0.03, 0.05, 0.15, 8]} />
        <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.3} metalness={0.9} roughness={0.1} />
      </mesh>
      {/* 选中/告警高亮环 */}
      {(selected || alarm) && (
        <mesh ref={ringRef} position={[0, -0.1, 0]}>
          <torusGeometry args={[0.18, 0.025, 8, 24]} />
          <meshBasicMaterial color={alarm ? alarmColor : healthColor} transparent opacity={selected && !alarm ? 1 : 0.6} />
        </mesh>
      )}
    </group>
  );
}

// ---------- 伺服电机 ----------
function ServoMotor({ selected, onClick, alarm }: {
  selected: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  alarm: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (alarm && matRef.current) {
      const intensity = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4));
      matRef.current.emissiveIntensity = selected ? 0.6 + intensity : intensity;
      matRef.current.emissive.set('#ef4444');
    } else if (selected && matRef.current) {
      matRef.current.emissiveIntensity = 0.4;
      matRef.current.emissive.set('#3b82f6');
    }
    if (alarm && ringRef.current) {
      const s = 1 + 0.18 * Math.sin(t * 4);
      ringRef.current.scale.set(s, s, s);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4));
    }
  });
  return (
    <group position={[-0.7, 0.3, -0.5]}>
      {/* 电机本体 */}
      <mesh
        position={[0, 0, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        onClick={onClick}
        castShadow
      >
        <cylinderGeometry args={[0.15, 0.18, 0.55, 12]} />
        <meshStandardMaterial
          ref={matRef}
          color={selected ? '#3b82f6' : alarm ? '#ef4444' : '#475569'}
          emissive={alarm ? '#ef4444' : selected ? '#3b82f6' : '#000'}
          emissiveIntensity={selected ? 0.4 : 0}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
      {/* 电机轴 */}
      <mesh position={[0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.3, 8]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.1} />
      </mesh>
      {/* 散热片 */}
      {[-0.15, -0.05, 0.05, 0.15].map((z, i) => (
        <mesh key={i} position={[0, 0, z]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.16, 0.01, 4, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      {/* 告警环 */}
      {(selected || alarm) && (
        <mesh ref={ringRef} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.21, 0.018, 6, 24]} />
          <meshBasicMaterial color={alarm ? '#ef4444' : '#3b82f6'} transparent opacity={selected && !alarm ? 1 : 0.6} />
        </mesh>
      )}
    </group>
  );
}

// ---------- 工作台 ----------
function WorkTable({ selected, onClick, alarm }: {
  selected: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  alarm: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (alarm && matRef.current) {
      const intensity = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4));
      matRef.current.emissiveIntensity = selected ? 0.4 + intensity : intensity;
      matRef.current.emissive.set('#ef4444');
    } else if (selected && matRef.current) {
      matRef.current.emissiveIntensity = 0.3;
      matRef.current.emissive.set('#22c55e');
    }
    if (alarm && ringRef.current) {
      const s = 1 + 0.12 * Math.sin(t * 4);
      ringRef.current.scale.set(s, 1, s);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4));
    }
  });
  return (
    <group position={[0, -0.2, 0.4]}>
      {/* 工作台面 */}
      <mesh position={[0, 0.08, 0]} onClick={onClick} receiveShadow castShadow>
        <boxGeometry args={[0.9, 0.12, 0.6]} />
        <meshStandardMaterial
          ref={matRef}
          color={selected ? '#22c55e' : alarm ? '#ef4444' : '#64748b'}
          emissive={alarm ? '#ef4444' : selected ? '#22c55e' : '#000'}
          emissiveIntensity={selected ? 0.3 : 0}
          metalness={0.9}
          roughness={0.15}
        />
      </mesh>
      {/* T 型槽线 */}
      {[-0.15, 0, 0.15].map((x, i) => (
        <mesh key={i} position={[x, 0.15, 0]}>
          <boxGeometry args={[0.02, 0.01, 0.55]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      ))}
      {/* 底座 */}
      <mesh position={[0, -0.15, 0]}>
        <boxGeometry args={[1.1, 0.25, 0.8]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* 告警环 */}
      {(selected || alarm) && (
        <mesh ref={ringRef} position={[0, 0.085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.02, 6, 32]} />
          <meshBasicMaterial color={alarm ? '#ef4444' : '#22c55e'} transparent opacity={selected && !alarm ? 1 : 0.6} />
        </mesh>
      )}
    </group>
  );
}

// ---------- 控制面板 ----------
function ControlPanel({ selected, onClick, alarm }: {
  selected: boolean;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
  alarm: boolean;
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (alarm && matRef.current) {
      const intensity = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4));
      matRef.current.emissiveIntensity = selected ? 0.4 + intensity : intensity;
      matRef.current.emissive.set('#ef4444');
    } else if (selected && matRef.current) {
      matRef.current.emissiveIntensity = 0.3;
      matRef.current.emissive.set('#8b5cf6');
    }
  });
  return (
    <group position={[0.7, 0.3, 0.3]}>
      {/* 面板外壳 */}
      <mesh
        position={[0, 0, 0]}
        rotation={[0, -0.6, 0]}
        onClick={onClick}
        castShadow
      >
        <boxGeometry args={[0.45, 0.6, 0.1]} />
        <meshStandardMaterial
          ref={matRef}
          color={selected ? '#8b5cf6' : alarm ? '#ef4444' : '#334155'}
          emissive={alarm ? '#ef4444' : selected ? '#8b5cf6' : '#000'}
          emissiveIntensity={selected ? 0.3 : 0}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>
      {/* 屏幕 */}
      <mesh position={[0.05, 0.05, 0.06]} rotation={[0, -0.6, 0]}>
        <planeGeometry args={[0.32, 0.38]} />
        <meshBasicMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.05, 0.05, 0.061]} rotation={[0, -0.6, 0]}>
        <planeGeometry args={[0.28, 0.34]} />
        <meshBasicMaterial color={alarm ? '#ef4444' : '#22d3ee'} opacity={0.15} transparent />
      </mesh>
      {/* 按钮 */}
      {[[-0.08, -0.2], [0.08, -0.2]].map(([bx, by], i) => (
        <mesh key={i} position={[bx + 0.02, by, 0.061]} rotation={[0, -0.6, 0]}>
          <circleGeometry args={[0.025, 12]} />
          <meshBasicMaterial color={i === 0 ? '#22c55e' : '#ef4444'} />
        </mesh>
      ))}
    </group>
  );
}

// ---------- 机身框架 ----------
function MachineFrame() {
  return (
    <group>
      {/* 底座 */}
      <mesh position={[0, -0.5, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.6, 0.3, 1.3]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
      </mesh>
      {/* 立柱 */}
      <mesh position={[0, 0.5, -0.5]} castShadow>
        <boxGeometry args={[0.5, 1.8, 0.5]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* 横梁 */}
      <mesh position={[0, 1.5, -0.3]} castShadow>
        <boxGeometry args={[0.6, 0.15, 0.85]} />
        <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* 底座导轨 */}
      <mesh position={[-0.3, -0.33, 0.15]}>
        <boxGeometry args={[0.1, 0.06, 1.0]} />
        <meshStandardMaterial color="#64748b" metalness={0.95} roughness={0.1} />
      </mesh>
      <mesh position={[0.3, -0.33, 0.15]}>
        <boxGeometry args={[0.1, 0.06, 1.0]} />
        <meshStandardMaterial color="#64748b" metalness={0.95} roughness={0.1} />
      </mesh>
      {/* 品牌标牌 */}
      <mesh position={[0, 0, -0.76]}>
        <planeGeometry args={[0.4, 0.2]} />
        <meshStandardMaterial color="#0f172a" metalness={0.9} roughness={0.1} />
      </mesh>
      <Text
        position={[0, 0, -0.75]}
        fontSize={0.07}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        SIEMENS 840D
      </Text>
    </group>
  );
}

// ---------- 旋转主轴动画 ----------
function RotatingSpindle() {
  const ref = useRef<THREE.Group>(null!);
  useFrame((_, delta) => {
    if (ref.current) {
      ref.current.children.forEach((child, i) => {
        if (child instanceof THREE.Mesh && i < 3) {
          child.rotation.y += delta * 2.5;
        }
      });
    }
  });
  return (
    <group ref={ref}>
      {/* 冷却液管 */}
      <mesh position={[0.2, 0.4, -0.2]} rotation={[0.3, 0, 0.2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[-0.2, 0.4, -0.2]} rotation={[0.3, 0, -0.2]}>
        <cylinderGeometry args={[0.02, 0.02, 0.6, 6]} />
        <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}

// ---------- 粒子散热效果 (故障设备) ----------
function OverheatParticles({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <Sparkles
      count={20}
      scale={[1.5, 2, 1.5]}
      size={1.5}
      speed={1.5}
      color="#ef4444"
      opacity={0.5}
      position={[0, 0.8, -0.5]}
    />
  );
}

// ---------- 严重故障红色蒙层 + 顶部警报灯 ----------
function CriticalOverlay({ visible, healthScore }: { visible: boolean; healthScore: number }) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null!);
  const beaconRef = useRef<THREE.Mesh>(null!);
  const beaconLightRef = useRef<THREE.PointLight>(null!);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (visible) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      if (matRef.current) {
        matRef.current.opacity = 0.08 + 0.18 * pulse;
        matRef.current.color.setRGB(1, 0.15 * pulse, 0.15 * pulse);
      }
      if (beaconRef.current) {
        beaconRef.current.scale.setScalar(0.9 + 0.1 * pulse);
        (beaconRef.current.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.5 * pulse;
      }
      if (beaconLightRef.current) {
        beaconLightRef.current.intensity = 0.5 + 1.2 * pulse;
      }
    } else if (matRef.current) {
      matRef.current.opacity = 0;
    }
  });
  if (!visible && healthScore >= 60) return null;
  return (
    <group>
      {/* 整机红色蒙层 (半透明) */}
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[2.2, 2.4, 1.7]} />
        <meshBasicMaterial
          ref={matRef}
          color="#ef4444"
          transparent
          opacity={0.15}
          depthWrite={false}
        />
      </mesh>
      {/* 顶部红色警报灯 */}
      <group position={[0, 2.0, -0.3]}>
        <mesh ref={beaconRef}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.9} />
        </mesh>
        <pointLight ref={beaconLightRef} color="#ef4444" intensity={1.2} distance={4} />
      </group>
    </group>
  );
}

// ---------- 3D 场景 ----------
function DeviceScene({ device, onSelectPart, selectedPart }: {
  device: Device;
  onSelectPart: (part: string | null) => void;
  selectedPart: string | null;
}) {
  // 部件告警状态：根据设备健康维度派生
  const partWarnings = derivePartWarnings(device.healthDimensions);
  const hasAnyAlarm = Object.values(partWarnings).some(Boolean);
  const isCritical = device.healthScore < 60;

  return (
    <>
      {/* 光照 */}
      <ambientLight intensity={isCritical ? 0.3 : 0.4} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={0.8}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
      />
      <pointLight position={[0, 2, 2]} intensity={0.4} color="#6366f1" />
      <pointLight position={[2, 1, -1]} intensity={0.3} color="#22d3ee" />
      {/* 底部补光 */}
      <spotLight
        position={[0, -0.8, 1.5]}
        angle={0.6}
        penumbra={0.5}
        intensity={0.3}
        color="#94a3b8"
      />

      {/* 地面 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} />
      </mesh>
      <gridHelper args={[8, 16, '#1e293b', '#0f172a']} position={[0, -0.99, 0]} />

      {/* 粒子氛围 */}
      <Sparkles count={40} scale={[4, 2, 4]} size={0.6} speed={0.3} color="#6366f1" opacity={0.25} />

      {/* 真实 glTF 模型 (若 /models/cnc-machine.glb 存在则加载，否则回退到下面的 primitive) */}
      <MachineModel
        selectedPart={selectedPart}
        partWarnings={partWarnings}
        isCritical={isCritical}
        position={[0, 0, 0]}
        scale={1}
      />

      {/* 机身 (primitive - 当 glTF 缺失时作为主视觉；当存在时，primitive 仍保留作为可交互层) */}
      <MachineFrame />

      {/* 可交互部件 - 故障部件自动呼吸闪烁 */}
      <SpindleUnit
        selected={selectedPart === 'spindle'}
        onClick={(e) => { e.stopPropagation(); onSelectPart('spindle'); }}
        healthScore={device.healthScore}
        alarm={partWarnings.spindle || isCritical}
      />
      <ServoMotor
        selected={selectedPart === 'motor'}
        onClick={(e) => { e.stopPropagation(); onSelectPart('motor'); }}
        alarm={partWarnings.motor || isCritical}
      />
      <WorkTable
        selected={selectedPart === 'table'}
        onClick={(e) => { e.stopPropagation(); onSelectPart('table'); }}
        alarm={partWarnings.table || isCritical}
      />
      <ControlPanel
        selected={selectedPart === 'controller'}
        onClick={(e) => { e.stopPropagation(); onSelectPart('controller'); }}
        alarm={partWarnings.controller || isCritical}
      />

      {/* 旋转主轴 */}
      <RotatingSpindle />

      {/* 过热粒子 */}
      <OverheatParticles visible={device.healthScore < 60} />

      {/* 红色蒙层 + 顶部警报灯 (仅在有告警时显示) */}
      <CriticalOverlay visible={hasAnyAlarm} healthScore={device.healthScore} />

      {/* OrbitControls */}
      <OrbitControls
        enableDamping
        dampingFactor={0.08}
        minDistance={2.5}
        maxDistance={6}
        maxPolarAngle={Math.PI / 2.2}
        target={[0, 0.3, 0]}
      />
    </>
  );
}

// ---------- 加载占位 ----------
function LoadingFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center text-cyan-400">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin mx-auto" />
        <p className="text-sm">加载 3D 模型…</p>
      </div>
    </div>
  );
}

// ---------- 导出组件 ----------
interface DeviceTwinProps {
  device: Device;
  selectedPart: string | null;
  onSelectPart: (part: string | null) => void;
}

export default function DeviceTwin({ device, selectedPart, onSelectPart }: DeviceTwinProps) {
  const partWarnings = derivePartWarnings(device.healthDimensions);
  const getPartInfo = (partKey: string | null) => {
    if (!partKey) return null;
    const isAlarm = partWarnings[partKey] || device.healthScore < 60;
    return { name: PART_NAMES[partKey] ?? partKey, isAlarm, ...PART_HEALTH[partKey] };
  };

  const partInfo = getPartInfo(selectedPart);

  return (
    <div className="w-full h-full relative flex">
      {/* 3D Canvas */}
      <div className="flex-1">
        <Suspense fallback={<LoadingFallback />}>
          <Canvas
            camera={{ position: [3.5, 2, 3.5], fov: 40 }}
            shadows
            gl={{ antialias: true }}
            style={{ background: 'radial-gradient(ellipse at center, #1e293b 0%, #020617 70%)' }}
          >
            <DeviceScene
              device={device}
              selectedPart={selectedPart}
              onSelectPart={onSelectPart}
            />
          </Canvas>
        </Suspense>
      </div>

      {/* 右侧信息面板 */}
      <div className="w-72 bg-slate-900/95 border-l border-slate-700/60 p-5 flex flex-col gap-4 overflow-y-auto">
        <div>
          <h3 className="text-white font-bold text-sm border-b border-slate-700 pb-2 mb-3">
            部件详情
          </h3>
        </div>

        {partInfo ? (
          <div className="space-y-5">
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider">部件名称</label>
              <div className="text-cyan-400 font-mono text-base mt-0.5">{partInfo.name}</div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">温度</span>
                  <span className={partInfo.temp > 60 ? 'text-red-400' : 'text-white'}>
                    {partInfo.temp}°C
                  </span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, (partInfo.temp / 100) * 100)}%`,
                      background: partInfo.temp > 60 ? '#ef4444' : partInfo.temp > 45 ? '#f59e0b' : '#22c55e',
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">振动</span>
                  <span className={partInfo.vibration > 5 ? 'text-red-400' : 'text-white'}>
                    {partInfo.vibration} mm/s
                  </span>
                </div>
                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, (partInfo.vibration / 15) * 100)}%`,
                      background: partInfo.vibration > 5 ? '#ef4444' : '#22c55e',
                    }}
                  />
                </div>
              </div>
            </div>

            {partInfo.warning && (
              <div className="bg-red-500/10 border border-red-500/30 rounded p-3">
                <div className="text-red-400 text-xs font-medium flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                  异常预警
                </div>
                <div className="text-red-300/80 text-xs mt-1">
                  {partInfo.temp > 60 ? '温度超出正常范围，建议停机检查' : '振动值偏高，需关注'}
                </div>
              </div>
            )}

            <div className="bg-slate-800 rounded border border-slate-700 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 text-xs">库存状态</span>
                <span className="text-orange-400 text-xs font-medium">低库存</span>
              </div>
              <div className="text-white text-xs">SKF-6004 轴承</div>
              <div className="text-slate-500 text-[10px]">剩余 2 件</div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
            <div className="w-16 h-16 border border-slate-700 rounded-full flex items-center justify-center mb-3 opacity-50">
              <span className="text-2xl">👆</span>
            </div>
            <p className="text-sm">点击 3D 部件</p>
            <p className="text-xs mt-1 text-slate-600">查看实时监测数据</p>
          </div>
        )}

        <div className="mt-auto pt-3 border-t border-slate-700/60 text-[9px] text-slate-600">
          拖拽旋转 · 滚轮缩放 · 右键平移
        </div>
      </div>
    </div>
  );
}