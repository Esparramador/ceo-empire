// Tráfico ambiente con los coches Blender ya construidos: circulan por las
// avenidas existentes, frenan si el jugador se cruza y encienden luces de noche.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { vehicleModel } from "../lib/assets";
import { runtime } from "../lib/world";
import { sfx } from "../lib/audio";
import { QUALITY, enhanceObject } from "./visuals";

const MODELS = ["rosso_ceo", "toro_azul", "volt_verde", "bianco_gt", "taxi_crafter", "dorado_royale", "sedan_negro", "toro_azul"];
const COUNT = QUALITY.tier === "low" ? 4 : QUALITY.tier === "medium" ? 6 : 8;

/** Punto/tangente de un rectángulo redondeado (circuito por avenidas). */
function circuitPoint(half: number, r: number, dist: number, out: THREE.Vector3, tan: THREE.Vector3) {
  const straightX = (half - r) * 2, straightZ = (half - r) * 2, arc = (Math.PI / 2) * r;
  const total = 2 * straightX + 2 * straightZ + 4 * arc;
  let d = ((dist % total) + total) % total;
  const seg = (len: number) => { if (d < len) return true; d -= len; return false; };
  // lado sur → este → norte → oeste (sentido horario visto desde arriba)
  if (seg(straightX)) { out.set(-half + r + d, 0, half); tan.set(1, 0, 0); return; }
  if (seg(arc)) { const a = Math.PI / 2 - d / r; out.set(half - r + Math.cos(a) * r, 0, half - r + Math.sin(a) * r); tan.set(Math.sin(a), 0, -Math.cos(a)); return; }
  if (seg(straightZ)) { out.set(half, 0, half - r - d); tan.set(0, 0, -1); return; }
  if (seg(arc)) { const a = -d / r; out.set(half - r + Math.cos(a) * r, 0, -half + r + Math.sin(a) * r); tan.set(Math.sin(a), 0, -Math.cos(a)); return; }
  if (seg(straightX)) { out.set(half - r - d, 0, -half); tan.set(-1, 0, 0); return; }
  if (seg(arc)) { const a = -Math.PI / 2 - d / r; out.set(-half + r + Math.cos(a) * r, 0, -half + r + Math.sin(a) * r); tan.set(Math.sin(a), 0, -Math.cos(a)); return; }
  if (seg(straightZ)) { out.set(-half, 0, -half + r + d); tan.set(0, 0, 1); return; }
  const a = Math.PI - d / r;
  out.set(-half + r + Math.cos(a) * r, 0, half - r + Math.sin(a) * r);
  tan.set(Math.sin(a), 0, -Math.cos(a));
}

function AmbientCar({ model, lane, offset, speed, reverse }: { model: string; lane: number; offset: number; speed: number; reverse: boolean }) {
  const { scene } = useGLTF(vehicleModel(model));
  const group = useRef<THREE.Group>(null!);
  const state = useRef({ dist: offset, speed: speed, honkAt: 0, wheel: 0 });
  const { obj, wheels, head, tail } = useMemo(() => {
    const obj = enhanceObject(scene.clone(true));
    const head: THREE.MeshStandardMaterial[] = [], tail: THREE.MeshStandardMaterial[] = [];
    obj.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const cloned = mats.map(mat => {
        if (mat.name === "headlight" || mat.name === "taillight") {
          const c = (mat as THREE.MeshStandardMaterial).clone();
          (mat.name === "headlight" ? head : tail).push(c);
          return c;
        }
        return mat;
      });
      m.material = Array.isArray(m.material) ? cloned : cloned[0];
    });
    const wheels = ["FL", "FR", "RL", "RR"].map(k => obj.getObjectByName(`wheel_${k}`)).filter((w): w is THREE.Object3D => !!w);
    return { obj, wheels, head, tail };
  }, [scene]);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), t: new THREE.Vector3() }), []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const s = state.current;
    circuitPoint(lane, 12, s.dist * (reverse ? -1 : 1), tmp.p, tmp.t);
    if (reverse) tmp.t.multiplyScalar(-1);
    // frena si el jugador (a pie o en coche) está delante
    const p = runtime.player.pos;
    const dx = p.x - tmp.p.x, dz = p.z - tmp.p.z;
    const ahead = dx * tmp.t.x + dz * tmp.t.z;
    const side = Math.abs(dx * tmp.t.z - dz * tmp.t.x);
    const blocked = ahead > 0 && ahead < 11 && side < 2.4;
    const target = blocked ? 0 : speed;
    s.speed += THREE.MathUtils.clamp(target - s.speed, -14 * d, 4.5 * d);
    if (blocked && ahead < 6 && runtime.clock - s.honkAt > 4) { s.honkAt = runtime.clock; sfx.honk(); }
    s.dist += s.speed * d;
    s.wheel += (s.speed * d) / 0.35;
    if (group.current) {
      group.current.position.set(tmp.p.x, 0, tmp.p.z);
      group.current.rotation.y = Math.atan2(tmp.t.x, tmp.t.z);
      group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, blocked ? 0.012 : 0, 0.08);
    }
    for (const w of wheels) w.rotation.x = s.wheel;
    for (const m of head) m.emissiveIntensity = 0.35 + runtime.night * 2.6;
    for (const m of tail) m.emissiveIntensity = blocked || s.speed < speed * 0.6 ? 3.6 : 0.4 + runtime.night * 1.1;
  });

  return <group ref={group}><primitive object={obj} /></group>;
}

export function Traffic() {
  const cars = useMemo(() => Array.from({ length: COUNT }, (_, i) => ({
    model: MODELS[i % MODELS.length],
    lane: [62.2, 57.8, 22.2, 17.8][i % 4],
    offset: i * 67 + 20,
    speed: 8.5 + (i % 3) * 1.8,
    reverse: i % 2 === 1,
  })), []);
  return <>{cars.map((c, i) => <AmbientCar key={i} {...c} />)}</>;
}
