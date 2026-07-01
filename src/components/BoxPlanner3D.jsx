'use client';

import { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Edges, GizmoHelper, GizmoViewport } from '@react-three/drei';

function Panel({ args, position, color, opacity = 0.85 }) {
  return (
    <mesh position={position}>
      <boxGeometry args={args} />
      <meshLambertMaterial color={color} transparent opacity={opacity} />
      <Edges color="#888888" />
    </mesh>
  );
}

function BoxScene({ boxData, port, showBracing }) {
  const { external: ext, material_thickness_mm: t } = boxData;
  // Convert mm → meters, and scale up for a comfortable viewport size.
  const S = 1;
  const W = (ext.width / 1000) * S;
  const H = (ext.height / 1000) * S;
  const D = (ext.depth / 1000) * S;
  const T = (t / 1000) * S;

  const mdf = '#d4a574';
  const baffle = '#6699cc';

  const driverR = W * 0.28;
  const bracing = boxData.bracing ?? [];

  return (
    <group>
      {/* 6 panels */}
      <Panel args={[W, T, D]} position={[0, H / 2 - T / 2, 0]} color={mdf} />
      <Panel args={[W, T, D]} position={[0, -H / 2 + T / 2, 0]} color={mdf} />
      <Panel args={[T, H - 2 * T, D]} position={[-W / 2 + T / 2, 0, 0]} color={mdf} />
      <Panel args={[T, H - 2 * T, D]} position={[W / 2 - T / 2, 0, 0]} color={mdf} />
      <Panel args={[W, H, T]} position={[0, 0, -D / 2 + T / 2]} color={baffle} opacity={0.9} />
      <Panel args={[W, H, T]} position={[0, 0, D / 2 - T / 2]} color={mdf} />

      {/* Driver cutout (baffle) */}
      <mesh position={[0, 0, -D / 2 + T / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[driverR, driverR, T * 1.1, 32]} />
        <meshLambertMaterial color="#222244" transparent opacity={0.7} />
      </mesh>

      {/* Port (rear, protruding +Z) */}
      {port?.shape === 'round' && port.diameter_mm && (
        <mesh position={[W * 0.22, -H * 0.2, D / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry
            args={[
              (port.diameter_mm / 1000 / 2) * S,
              (port.diameter_mm / 1000 / 2) * S,
              ((port.length_mm ?? 120) / 1000) * S + T,
              24,
            ]}
          />
          <meshLambertMaterial color="#444466" />
        </mesh>
      )}
      {port?.shape === 'rectangular' && port.width_mm && (
        <mesh position={[0, -H / 2 + (port.height_mm / 1000 / 2) * S + T, -D / 2 + ((port.length_mm ?? 200) / 1000 / 2) * S + T]}>
          <boxGeometry args={[(port.width_mm / 1000) * S, (port.height_mm / 1000) * S, ((port.length_mm ?? 200) / 1000) * S]} />
          <meshLambertMaterial color="#333355" transparent opacity={0.6} />
        </mesh>
      )}

      {/* Internal bracing */}
      {showBracing &&
        bracing.map((b, i) =>
          b.plane === 'horizontal' ? (
            <Panel key={i} args={[T, H - 2 * T, D - 2 * T]} position={[0, 0, 0]} color="#8a6d3b" opacity={0.5} />
          ) : (
            <Panel key={i} args={[W - 2 * T, T, D - 2 * T]} position={[0, 0, 0]} color="#8a6d3b" opacity={0.5} />
          )
        )}
    </group>
  );
}

export default function BoxPlanner3D({ boxData, port, showBracing }) {
  const mountRef = useRef();
  if (!boxData?.external) {
    return <div className="grid h-[400px] place-items-center text-slate-400">Calculate a box to preview it in 3D.</div>;
  }
  const maxDim = Math.max(boxData.external.width, boxData.external.height, boxData.external.depth) / 1000;
  const camPos = maxDim * 2.2;

  return (
    <div ref={mountRef} style={{ width: '100%', height: 420, borderRadius: 8, overflow: 'hidden' }}>
      <Canvas camera={{ position: [camPos, camPos * 0.8, camPos], fov: 45 }} style={{ background: '#1a1a2e' }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[2, 4, 2]} intensity={0.9} />
        <BoxScene boxData={boxData} port={port} showBracing={showBracing} />
        <gridHelper args={[maxDim * 3, 24, '#333355', '#222244']} position={[0, -boxData.external.height / 1000 / 2, 0]} />
        <OrbitControls enableDamping />
        <GizmoHelper alignment="bottom-right" margin={[60, 60]}>
          <GizmoViewport axisColors={['#f87171', '#34d399', '#6699cc']} labelColor="white" />
        </GizmoHelper>
      </Canvas>
    </div>
  );
}
