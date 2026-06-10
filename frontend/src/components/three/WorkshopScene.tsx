import React, { useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Sky, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { Device, DeviceStatus } from '../../types';
import { useNavigate } from 'react-router-dom';

// ---------- 设备节点 ----------
const STATUS_COLOR: Record<DeviceStatus, string> = {
  running: '#22c55e',
  warning: '#f59e0b',
  stopped: '#ef4444',
  maintenance: '#3b82f6',
};

const STATUS_HEIGHT: Record<DeviceStatus, number> = {
  running: 0.6,
  warning: 0.75,
  stopped: 0.5,
  maintenance: 0.55,
};

function DeviceMarker({ device, position, onClick }: {
  device: Device;
  position: [number, number, number];
  onClick: () => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const ringRef = useRef<THREE.Mesh>(null!);
  const [hovered, setHovered] = React.useState(false);

  useFrame((_, delta) => {
    if (ringRef.current) {
      const targetScale = hovered ? 1.6 : (device.status === 'stopped' ? 1.3 : 1.2);
      ringRef.current.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, 1),
        4 * delta,
      );
      // 故障设备光环脉动
      const pulseOpacity = device.status === 'stopped'
        ? 0.25 + Math.sin(Date.now() / 300) * 0.15
        : device.status === 'warning'
        ? 0.3 + Math.sin(Date.now() / 600) * 0.1
        : hovered ? 0.5 : 0.2;
      ringRef.current.material = new THREE.MeshBasicMaterial({
        color: STATUS_COLOR[device.status],
        transparent: true,
        opacity: pulseOpacity,
        side: THREE.DoubleSide,
      });
    }
    // 故障设备柱体闪烁
    if (meshRef.current && device.status === 'stopped') {
      const m = meshRef.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.4 + Math.sin(Date.now() / 250) * 0.4;
    }
  });

  const color = STATUS_COLOR[device.status];
  const height = STATUS_HEIGHT[device.status];

  return (
    <group position={position}>
      {/* 底座光环 */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.4, 0.5, 48]} />
        <meshBasicMaterial color={color} transparent opacity={0.2} side={THREE.DoubleSide} />
      </mesh>
      {/* 柱体 */}
      <mesh
        ref={meshRef}
        position={[0, height / 2, 0]}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick(); }}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        castShadow
      >
        <boxGeometry args={[0.32, height, 0.32]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={hovered ? 0.8 : 0.3}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>
      {/* 顶部发光球 */}
      <mesh position={[0, height + 0.12, 0]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1}
        />
      </mesh>
      {/* 标签 */}
      <Text
        position={[0, height + 0.4, 0]}
        fontSize={0.14}
        color="white"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="black"
      >
        {device.id}
      </Text>
      {/* 健康分 */}
      <Text
        position={[0, height + 0.6, 0]}
        fontSize={0.11}
        color={device.healthScore >= 80 ? '#86efac' : device.healthScore >= 60 ? '#fde68a' : '#fca5a5'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.015}
        outlineColor="black"
      >
        {`${device.healthScore}分`}
      </Text>
      {/* 脉冲光柱（运行中设备） */}
      {device.status === 'running' && (
        <PulseBeam position={[0, height + 0.3, 0]} color={color} />
      )}
    </group>
  );
}

function PulseBeam({ position, color }: { position: [number, number, number]; color: string }) {
  const meshRef = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    if (meshRef.current) {
      const s = 1 + Math.sin(clock.elapsedTime * 3) * 0.3;
      meshRef.current.scale.set(1, s * 2, 1);
      (meshRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.15 + Math.sin(clock.elapsedTime * 3) * 0.1;
    }
  });
  return (
    <mesh ref={meshRef} position={position}>
      <cylinderGeometry args={[0.04, 0.04, 0.6, 8]} />
      <meshBasicMaterial color={color} transparent opacity={0.15} />
    </mesh>
  );
}

// ---------- 车间立柱 ----------
function Pillar({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position} castShadow>
      <boxGeometry args={[0.25, 4, 0.25]} />
      <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} />
    </mesh>
  );
}

// ---------- 输送带 ----------
function ConveyorBelt({ start, end }: { start: [number, number, number]; end: [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null!);
  const midX = (start[0] + end[0]) / 2;
  const midZ = (start[2] + end[2]) / 2;
  const length = Math.hypot(end[0] - start[0], end[2] - start[2]);
  const angle = Math.atan2(end[2] - start[2], end[0] - start[0]);

  useFrame(({ clock }) => {
    ref.current.material = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.9,
      roughness: 0.2,
    });
    // 微小动画
    ref.current.position.y = 0.06 + Math.sin(clock.elapsedTime * 2) * 0.003;
  });

  return (
    <mesh ref={ref} position={[midX, 0.05, midZ]} rotation={[0, angle, 0]}>
      <boxGeometry args={[length, 0.1, 0.5]} />
      <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.2} />
    </mesh>
  );
}

// ---------- 地面网格 ----------
function FloorGrid() {
  return (
    <group>
      {/* 地面 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[20, 16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.9} metalness={0.1} />
      </mesh>
      {/* 网格线 */}
      <gridHelper args={[20, 20, '#334155', '#1e293b']} position={[0, 0, 0]} />
    </group>
  );
}

// ---------- 车间场景 ----------
function Scene({ devices }: {
  devices: Device[];
}) {
  const navigate = useNavigate();
  const controlsRef = useRef<any>(null);

  // 将设备排列在 3D 空间
  const devicePositions = useMemo(() => {
    const cols = 4;
    const spacingX = 2.8;
    const spacingZ = 2.5;
    const offsetX = -(cols - 1) * spacingX / 2;
    const offsetZ = -3;
    return devices.map((d, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      return {
        device: d,
        position: [offsetX + col * spacingX, 0, offsetZ + row * spacingZ] as [number, number, number],
      };
    });
  }, [devices]);

  return (
    <>
      {/* 环境 */}
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[8, 12, 6]}
        intensity={0.6}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <pointLight position={[0, 8, 0]} intensity={0.3} color="#6366f1" />
      <Sky sunPosition={[10, 5, 5]} turbidity={1} rayleigh={0.5} />

      {/* 粒子氛围 */}
      <Sparkles count={80} scale={[18, 3, 14]} size={1.2} speed={0.3} color="#6366f1" opacity={0.3} />
      <Sparkles count={30} scale={[10, 2, 8]} size={0.8} speed={0.5} color="#22d3ee" opacity={0.4} />

      <FloorGrid />

      {/* 立柱 */}
      <Pillar position={[-8, 2, -6]} />
      <Pillar position={[8, 2, -6]} />
      <Pillar position={[-8, 2, 6]} />
      <Pillar position={[8, 2, 6]} />

      {/* 输送带 */}
      <ConveyorBelt start={[-7, 0, -4]} end={[7, 0, -4]} />
      <ConveyorBelt start={[-7, 0, 3]} end={[7, 0, 3]} />

      {/* 设备节点 */}
      {devicePositions.map(({ device, position }) => (
        <DeviceMarker
          key={device.id}
          device={device}
          position={position}
          onClick={() => navigate(`/devices/${device.id}`)}
        />
      ))}

      {/* OrbitControls */}
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={6}
        maxDistance={18}
        maxPolarAngle={Math.PI / 2.4}
        target={[0, 0, -0.5]}
      />
    </>
  );
}

// ---------- 加载占位 ----------
function LoadingFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center text-cyan-400 text-sm animate-pulse z-10">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin mx-auto" />
        <p>加载 3D 场景…</p>
      </div>
    </div>
  );
}

// ---------- 导出组件 ----------
export default function WorkshopScene({ devices }: {
  devices: Device[];
}) {
  const onlineCount = devices.filter(d => d.status === 'running').length;
  const totalCount = devices.length;

  return (
    <div className="w-full h-full relative">
      <Suspense fallback={<LoadingFallback />}>
        <Canvas
          camera={{ position: [8, 10, 8], fov: 45 }}
          shadows
          gl={{ antialias: true, alpha: true }}
          style={{ background: 'radial-gradient(ellipse at center, #0f172a 0%, #020617 70%)' }}
        >
          <Scene devices={devices} />
        </Canvas>
      </Suspense>
      {/* HUD 覆盖层 */}
      <div className="absolute top-3 left-3 flex gap-2 z-10 pointer-events-none flex-col">
        <div className="flex gap-2">
          <div className="bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded border border-cyan-500/30 text-white text-[10px] flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            在线 <span className="text-green-400 font-bold">{onlineCount}</span>/{totalCount}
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
      <div className="absolute bottom-3 left-3 text-[9px] text-slate-500 z-10 pointer-events-none">
        拖拽旋转 · 滚轮缩放 · 点击设备跳转
      </div>
    </div>
  );
}