// Efectos de partículas/trazadoras con pool fijo (sin allocs por frame):
// chispas de impacto/choque, polvo al correr/aterrizar, humo de derrape,
// salpicaduras, confeti dorado al cobrar y destello de disparo.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { QUALITY } from "./visuals";

export type EffectKind = "sparks" | "dust" | "smoke" | "cash" | "hit" | "splash" | "confetti";
const MAX = QUALITY.tier === "low" ? 500 : 1200;
const pos = new Float32Array(MAX * 3);
const col = new Float32Array(MAX * 3);
const vel = new Float32Array(MAX * 3);
const life = new Float32Array(MAX);
const maxLife = new Float32Array(MAX);
const grav = new Float32Array(MAX);
let cursor = 0;
const tmpColor = new THREE.Color();

export function spawnEffect(kind: EffectKind, p: THREE.Vector3, color = "#ffd700", count = 14, power = 1) {
  if (QUALITY.reducedMotion && (kind === "confetti" || kind === "cash")) count = Math.ceil(count / 3);
  tmpColor.set(color);
  for (let i = 0; i < count; i++) {
    const idx = cursor; cursor = (cursor + 1) % MAX;
    const a = Math.random() * Math.PI * 2;
    const up = kind === "cash" || kind === "confetti" ? 2.2 + Math.random() * 2.4
      : kind === "smoke" || kind === "dust" ? 0.5 + Math.random() * 0.8
      : kind === "splash" ? 1 + Math.random() * 1.6
      : (Math.random() - 0.25) * 3.2;
    const spread = (kind === "smoke" || kind === "dust" ? 0.7 : 2.4) * power * (0.35 + Math.random());
    pos[idx * 3] = p.x + (Math.random() - 0.5) * 0.4;
    pos[idx * 3 + 1] = Math.max(0.08, p.y + (Math.random() - 0.5) * 0.3);
    pos[idx * 3 + 2] = p.z + (Math.random() - 0.5) * 0.4;
    vel[idx * 3] = Math.cos(a) * spread;
    vel[idx * 3 + 1] = up * power;
    vel[idx * 3 + 2] = Math.sin(a) * spread;
    const c = kind === "dust" ? tmpColor.clone().lerp(new THREE.Color("#9a8d7a"), 0.7)
      : kind === "smoke" ? new THREE.Color().setScalar(0.35 + Math.random() * 0.3)
      : kind === "cash" ? new THREE.Color(Math.random() < 0.5 ? "#ffd700" : "#2dd49f")
      : tmpColor;
    col[idx * 3] = c.r; col[idx * 3 + 1] = c.g; col[idx * 3 + 2] = c.b;
    maxLife[idx] = life[idx] = kind === "smoke" ? 1.1 + Math.random() : kind === "cash" || kind === "confetti" ? 1.2 + Math.random() * 0.7 : 0.35 + Math.random() * 0.55;
    grav[idx] = kind === "smoke" || kind === "dust" ? -0.6 : kind === "cash" || kind === "confetti" ? 4.5 : 8;
  }
}

// Trazadoras de disparo
const TRACERS = 24;
const tracerPos = new Float32Array(TRACERS * 6);
const tracerLife = new Float32Array(TRACERS);
let tracerCursor = 0;
let flashAt: THREE.Vector3 | null = null;
export function spawnTracer(from: THREE.Vector3, to: THREE.Vector3) {
  const i = tracerCursor; tracerCursor = (tracerCursor + 1) % TRACERS;
  tracerPos.set([from.x, from.y, from.z, to.x, to.y, to.z], i * 6);
  tracerLife[i] = 0.09;
  flashAt = from.clone();
}

export function Effects() {
  const points = useRef<THREE.Points>(null!);
  const lines = useRef<THREE.LineSegments>(null!);
  const flash = useRef<THREE.PointLight>(null!);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    return g;
  }, []);
  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(tracerPos, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 500);
    return g;
  }, []);
  const flashLife = useRef(0);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < MAX; i++) {
      if (life[i] <= 0) { if (pos[i * 3 + 1] > -50) pos[i * 3 + 1] = -100; continue; }
      life[i] -= d;
      vel[i * 3 + 1] -= grav[i] * d;
      const drag = 1 - Math.min(0.9, d * 1.8);
      vel[i * 3] *= drag; vel[i * 3 + 2] *= drag;
      pos[i * 3] += vel[i * 3] * d;
      pos[i * 3 + 1] += vel[i * 3 + 1] * d;
      pos[i * 3 + 2] += vel[i * 3 + 2] * d;
      if (pos[i * 3 + 1] < 0.05) { pos[i * 3 + 1] = 0.05; vel[i * 3 + 1] *= -0.35; }
    }
    (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
    let anyTracer = false;
    for (let i = 0; i < TRACERS; i++) {
      if (tracerLife[i] > 0) { tracerLife[i] -= d; anyTracer = true; if (tracerLife[i] <= 0) tracerPos.fill(0, i * 6, i * 6 + 6); }
    }
    if (anyTracer) (lineGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    if (flashAt && flash.current) { flash.current.position.copy(flashAt); flashLife.current = 0.07; flashAt = null; }
    if (flash.current) { flashLife.current = Math.max(0, flashLife.current - d); flash.current.intensity = flashLife.current > 0 ? 26 : 0; }
  });

  return (
    <>
      <points ref={points} geometry={geo} frustumCulled={false}>
        <pointsMaterial size={0.16} vertexColors transparent opacity={0.92} depthWrite={false} sizeAttenuation />
      </points>
      <lineSegments ref={lines} geometry={lineGeo} frustumCulled={false}>
        <lineBasicMaterial color="#ffe9a8" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
      </lineSegments>
      <pointLight ref={flash} color="#ffd9a0" intensity={0} distance={12} decay={2} />
    </>
  );
}
