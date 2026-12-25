// Capa idle DENTRO del mundo construido: balizas en los 9 negocios reales,
// brillo del edificio según unidades del generador mapeado y managers IA
// visibles como robots trabajando en la puerta de su negocio.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { BUSINESSES } from "../lib/gameData";
import { useGame } from "../lib/gameStore";
import { GENERATORS } from "../engine/balance";
import { useIdle } from "../idle/idleStore";
import { GENERATOR_WORLD, PRESTIGE_BUSINESS_ID, generatorOfBusiness } from "../idle/integration";

function ManagerRobot({ pos, color, name }: { pos: [number, number, number]; color: string; name: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.elapsedTime;
    ref.current.position.y = Math.abs(Math.sin(t * 3 + pos[0])) * 0.12; // tecleando / trabajando
    ref.current.rotation.y = Math.sin(t * 0.7 + pos[2]) * 0.6;
  });
  return (
    <group position={pos}>
      <group ref={ref}>
        <mesh position={[0, 0.85, 0]} castShadow><capsuleGeometry args={[0.32, 0.7, 4, 12]} /><meshStandardMaterial color="#151a24" emissive={color} emissiveIntensity={0.35} metalness={0.7} roughness={0.3} /></mesh>
        <mesh position={[0, 1.62, 0]} castShadow><sphereGeometry args={[0.3, 20, 16]} /><meshStandardMaterial color="#e8ecf4" metalness={0.6} roughness={0.25} /></mesh>
        <mesh position={[0, 1.66, 0.24]}><boxGeometry args={[0.36, 0.1, 0.08]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} /></mesh>
        <mesh position={[0, 2.02, 0]}><sphereGeometry args={[0.07, 10, 8]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.5} /></mesh>
      </group>
      <Html position={[0, 2.45, 0]} center distanceFactor={26} occlude={false}>
        <div className="city-label">🤖 {name}</div>
      </Html>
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
  const color = gen?.color ?? "#ffd700";
  useFrame(({ clock }) => {
    if (ring.current) {
      const s = 1 + Math.sin(clock.elapsedTime * (ready ? 6 : 2)) * 0.08;
      ring.current.scale.set(s, s, 1);
    }
  });
  const glowH = Math.min(b.building.h, 2 + units * 0.35 + level * 2);
  return (
    <group>
      {/* anillo en el marcador de compra real del negocio */}
      <mesh ref={ring} position={[b.pos[0], 0.12, b.pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.5, 1.85, 40]} />
        <meshBasicMaterial color={ready ? "#ffffff" : color} transparent opacity={level ? 0.95 : 0.45} side={THREE.DoubleSide} />
      </mesh>
      {/* haz de luz: visible desde lejos, altura según imperio */}
      <mesh position={[b.pos[0], 6 + units * 0.15, b.pos[2]]}>
        <cylinderGeometry args={[0.16, 0.16, 12 + units * 0.3, 8]} />
        <meshBasicMaterial color={color} transparent opacity={level ? 0.5 : 0.18} />
      </mesh>
      {/* brillo del edificio existente según unidades idle */}
      {units > 0 && (
        <mesh position={[b.building.x, glowH / 2, b.building.z]}>
          <boxGeometry args={[b.building.w + 0.4, glowH, b.building.d + 0.4]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.18} transparent opacity={0.07} depthWrite={false} />
        </mesh>
      )}
      <Html position={[b.pos[0], 3.4, b.pos[2]]} center distanceFactor={30} occlude={false}>
        <div className="city-label" style={{ borderColor: color }}>
          {b.icon} {gen ? `${gen.icon} ${units}` : "📈 Bolsa"}{level ? ` · Nv${level}` : ""}{ready ? " · ¡COBRAR!" : ""}
        </div>
      </Html>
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
