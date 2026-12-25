// Capa idle DENTRO del mundo construido: balizas en los 9 negocios reales,
// brillo del edificio según unidades del generador mapeado y managers IA
// visibles como robots trabajando en la puerta de su negocio.
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { BUSINESSES } from "../lib/gameData";
import { useGame } from "../lib/gameStore";
import { GENERATORS } from "../engine/balance";
import { useIdle } from "../idle/idleStore";
import { GENERATOR_WORLD, PRESTIGE_BUSINESS_ID, generatorOfBusiness } from "../idle/integration";
import { groundHeight } from "../lib/city";
import { runtime } from "../lib/world";
import { sfx } from "../lib/audio";
import { spawnEffect } from "./Effects";

function ManagerRobot({ pos, color, name }: { pos: [number, number, number]; color: string; name: string }) {
  const ref = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const holo = useRef<THREE.Mesh>(null);
  const [near, setNear] = useState(false);
  const nearAcc = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (ref.current) {
      ref.current.position.y = 0.16 + Math.sin(t * 2.2 + pos[0]) * 0.07; // levita trabajando
      ref.current.rotation.y = Math.sin(t * 0.7 + pos[2]) * 0.55;
    }
    if (armL.current) armL.current.rotation.x = -0.9 + Math.sin(t * 9 + pos[0]) * 0.35;
    if (armR.current) armR.current.rotation.x = -0.9 + Math.cos(t * 10 + pos[2]) * 0.35;
    if (holo.current) { holo.current.rotation.y = t * 1.6; holo.current.position.y = 1.05 + Math.sin(t * 2.6) * 0.06; }
    nearAcc.current += dt;
    if (nearAcc.current > 0.4) {
      nearAcc.current = 0;
      setNear(Math.hypot(runtime.player.pos.x - pos[0], runtime.player.pos.z - pos[2]) < 30);
    }
  });
  const y = groundHeight(pos[0], pos[2]);
  return (
    <group position={[pos[0], y, pos[2]]}>
      <group ref={ref}>
        <mesh position={[0, 0.85, 0]} castShadow><capsuleGeometry args={[0.32, 0.7, 6, 16]} /><meshPhysicalMaterial color="#151a24" emissive={color} emissiveIntensity={0.3} metalness={0.75} roughness={0.28} clearcoat={0.7} envMapIntensity={1.5} /></mesh>
        <mesh position={[0, 0.92, 0.3]}><boxGeometry args={[0.34, 0.42, 0.04]} /><meshStandardMaterial color="#0a1420" emissive={color} emissiveIntensity={1.5} roughness={0.15} metalness={0.4} /></mesh>
        <mesh position={[0, 1.62, 0]} castShadow><sphereGeometry args={[0.3, 24, 18]} /><meshPhysicalMaterial color="#e8ecf4" metalness={0.65} roughness={0.2} clearcoat={0.8} envMapIntensity={1.6} /></mesh>
        <mesh position={[0, 1.66, 0.24]}><boxGeometry args={[0.38, 0.11, 0.09]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.6} /></mesh>
        <mesh position={[0, 1.92, 0]}><cylinderGeometry args={[0.02, 0.02, 0.22, 6]} /><meshStandardMaterial color="#9aa6b5" metalness={1} roughness={0.25} /></mesh>
        <mesh position={[0, 2.06, 0]}><sphereGeometry args={[0.075, 12, 10]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={3} /></mesh>
        {([[-1, armL], [1, armR]] as const).map(([side, r]) => (
          <group key={side} ref={r} position={[side * 0.38, 1.12, 0]}>
            <mesh position={[0, -0.28, 0]} castShadow><capsuleGeometry args={[0.09, 0.42, 4, 10]} /><meshStandardMaterial color="#232b38" metalness={0.8} roughness={0.32} envMapIntensity={1.3} /></mesh>
            <mesh position={[0, -0.58, 0.05]}><sphereGeometry args={[0.11, 12, 10]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} metalness={0.6} roughness={0.3} /></mesh>
          </group>
        ))}
        <mesh ref={holo} position={[0, 1.05, 0.62]}>
          <octahedronGeometry args={[0.17, 0]} />
          <meshBasicMaterial color={color} transparent opacity={0.75} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.58, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.65} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {near && <Html position={[0, 2.5, 0]} center distanceFactor={26} occlude={false}>
        <div className="city-label">🤖 {name}</div>
      </Html>}
    </group>
  );
}

function BusinessBeacon({ businessId }: { businessId: string }) {
  const b = BUSINESSES.find(x => x.id === businessId)!;
  const map = generatorOfBusiness(businessId);
  const gen = map ? GENERATORS.find(g => g.id === map.generatorId) : undefined;
  const units = useIdle(s => (map ? s.idle.units[map.generatorId] ?? 0 : 0));
  const ready = useIdle(s => (map ? (s.idle.progress[map.generatorId] ?? 0) >= 1 && (s.idle.units[map.generatorId] ?? 0) > 0 && !s.idle.managers.includes(map.generatorId) : false));
  const managed = useIdle(s => (map ? s.idle.managers.includes(map.generatorId) : false));
  const level = useGame(s => s.ownedBusinesses[businessId] ?? 0);
  const ring = useRef<THREE.Mesh>(null);
  const [near, setNear] = useState(false);
  const nearAcc = useRef(0);
  const wasReady = useRef(false);
  const color = gen?.color ?? "#ffd700";
  useEffect(() => {
    if (ready && !wasReady.current) {
      const d = Math.hypot(runtime.player.pos.x - b.pos[0], runtime.player.pos.z - b.pos[2]);
      if (d < 45) { sfx.collect(); spawnEffect("cash", new THREE.Vector3(b.pos[0], 1.4, b.pos[2]), color, 22, 1); }
      if (d < 18 && navigator.vibrate) navigator.vibrate(35);
    }
    wasReady.current = ready;
  }, [ready, b.pos, color]);
  useFrame(({ clock }, dt) => {
    if (ring.current) {
      const s = 1 + Math.sin(clock.elapsedTime * (ready ? 6 : 2)) * 0.08;
      ring.current.scale.set(s, s, 1);
    }
    nearAcc.current += dt;
    if (nearAcc.current > 0.35) {
      nearAcc.current = 0;
      setNear(Math.hypot(runtime.player.pos.x - b.pos[0], runtime.player.pos.z - b.pos[2]) < 55);
    }
  });
  const glowH = Math.min(b.building.h, 2 + units * 0.35 + level * 2);
  return (
    <group>
      {/* anillo en el marcador de compra real del negocio */}
      <mesh ref={ring} position={[b.pos[0], groundHeight(b.pos[0], b.pos[2]) + 0.12, b.pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.5, 1.85, 40]} />
        <meshBasicMaterial color={ready ? "#ffffff" : color} transparent opacity={level ? 0.95 : 0.45} side={THREE.DoubleSide} />
      </mesh>
      {/* haz de luz: visible desde lejos, altura según imperio */}
      <mesh position={[b.pos[0], Math.min(16, 6 + units * 0.12), b.pos[2]]}>
        <cylinderGeometry args={[0.16, 0.16, Math.min(32, 12 + units * 0.24), 8]} />
        <meshBasicMaterial color={color} transparent opacity={level ? 0.5 : 0.18} />
      </mesh>
      {/* brillo del edificio existente según unidades idle */}
      {units > 0 && (
        <mesh position={[b.building.x, glowH / 2, b.building.z]}>
          <boxGeometry args={[b.building.w + 0.4, glowH, b.building.d + 0.4]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.18} transparent opacity={0.07} depthWrite={false} />
        </mesh>
      )}
      {near && <Html position={[b.pos[0], 3.4, b.pos[2]]} center distanceFactor={30} occlude={false}>
        <div className="city-label" style={{ borderColor: color }}>
          {b.icon} {gen ? `${gen.icon} ${units}` : "📈 Bolsa"}{level ? ` · Nv${level}` : ""}{ready ? " · ¡COBRAR!" : ""}
        </div>
      </Html>}
      {managed && gen && <ManagerRobot pos={[b.pos[0] + 1.6, 0, b.pos[2] + 0.6]} color={color} name={gen.manager} />}
    </group>
  );
}

export function IdleWorld() {
  return (
    <group>
      {GENERATOR_WORLD.map(w => <BusinessBeacon key={w.businessId} businessId={w.businessId} />)}
      <BusinessBeacon businessId={PRESTIGE_BUSINESS_ID} />
    </group>
  );
}
