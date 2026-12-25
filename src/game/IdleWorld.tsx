// Capa idle DENTRO del mundo construido: balizas en los 9 negocios reales,
// brillo del edificio según unidades del generador mapeado y managers IA
// visibles como robots trabajando en la puerta de su negocio.
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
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
import { shopyModel } from "../lib/assets";
import { enhanceObject } from "./visuals";

function ManagerRobot({ pos, color, name }: { pos: [number, number, number]; color: string; name: string }) {
  const ref = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const holo = useRef<THREE.Mesh>(null);
  const [near, setNear] = useState(false);
  const nearAcc = useRef(0);
  const { scene } = useGLTF(shopyModel("manager_ia"));
  const robot = useMemo(() => {
    const c = scene.clone(true);
    c.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    enhanceObject(c); return c;
  }, [scene]);
  useEffect(() => {
    armL.current = robot.getObjectByName("arm_L") as THREE.Group | null;
    armR.current = robot.getObjectByName("arm_R") as THREE.Group | null;
  }, [robot]);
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
        <primitive object={robot} />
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
