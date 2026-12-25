// Detalle urbano procedural sobre la ciudad Blender existente: equipos de
// tejado, antenas con baliza, charcos reflectantes cuando llueve, alcantarillas
// y agua animada de la fuente. Todo instanciado (pocos draw calls).
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CITY } from "../lib/city";
import { runtime } from "../lib/world";
import { QUALITY } from "./visuals";

function seeded(seed: number) { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

function Instanced({ geo, mat, transforms, shadows = true }: {
  geo: THREE.BufferGeometry; mat: THREE.Material; transforms: THREE.Matrix4[]; shadows?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useMemo(() => { /* matrices se fijan en el primer frame disponible */ }, []);
  useFrame(() => {
    const im = ref.current;
    if (!im || im.userData.done) return;
    transforms.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.userData.done = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, transforms.length]} castShadow={shadows} receiveShadow frustumCulled={false} />;
}

const M = (x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
    new THREE.Vector3(sx, sy, sz),
  );

export function CityDetail() {
  const beaconMat = useRef<THREE.MeshStandardMaterial>(null!);
  const puddleMat = useRef<THREE.MeshPhysicalMaterial>(null!);
  const water = useRef<THREE.Mesh>(null!);

  const { ac, antennas, beacons, puddles, drains } = useMemo(() => {
    const rnd = seeded(20261225);
    const ac: THREE.Matrix4[] = [], antennas: THREE.Matrix4[] = [], beacons: THREE.Matrix4[] = [];
    for (const b of CITY.buildings) {
      const units = QUALITY.tier === "low" ? 1 : 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < units; i++) {
        ac.push(M(b.x + (rnd() - 0.5) * Math.max(2, b.w - 5), b.h + 0.75, b.z + (rnd() - 0.5) * Math.max(2, b.d - 5),
          rnd() * Math.PI, 1.6 + rnd() * 1.6, 1.1 + rnd() * 0.7, 1.4 + rnd() * 1.4));
      }
      if (b.h > 20 && rnd() < 0.75) {
        const ax = b.x + (rnd() - 0.5) * (b.w / 2), az = b.z + (rnd() - 0.5) * (b.d / 2);
        const ah = 3 + rnd() * 4;
        antennas.push(M(ax, b.h + ah / 2, az, 0, 1, ah, 1));
        beacons.push(M(ax, b.h + ah + 0.18, az, 0, 1, 1, 1));
      }
    }
    const puddles: THREE.Matrix4[] = [], drains: THREE.Matrix4[] = [];
    for (const c of CITY.roads.centers) for (let t = -120; t <= 120; t += 16) {
      if (rnd() < 0.72) puddles.push(M(c + (rnd() - 0.5) * 6, 0.02, t + (rnd() - 0.5) * 8, rnd() * Math.PI, 1.6 + rnd() * 3.2, 1, 1 + rnd() * 2));
      if (rnd() < 0.72) puddles.push(M(t + (rnd() - 0.5) * 8, 0.02, c + (rnd() - 0.5) * 6, rnd() * Math.PI, 1.6 + rnd() * 3.2, 1, 1 + rnd() * 2));
      drains.push(M(c + CITY.roads.halfWidth - 0.7, 0.015, t + 4, 0, 1, 1, 1));
    }
    return { ac, antennas, beacons, puddles, drains };
  }, []);

  const geos = useMemo(() => ({
    ac: new THREE.BoxGeometry(1, 1, 1),
    antenna: new THREE.CylinderGeometry(0.05, 0.09, 1, 6),
    beacon: new THREE.SphereGeometry(0.17, 10, 8),
    puddle: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
    drain: new THREE.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2),
  }), []);
  const mats = useMemo(() => ({
    ac: new THREE.MeshStandardMaterial({ color: "#7d858d", roughness: 0.55, metalness: 0.55, envMapIntensity: 0.9 }),
    antenna: new THREE.MeshStandardMaterial({ color: "#2c3138", roughness: 0.4, metalness: 0.8 }),
    drain: new THREE.MeshStandardMaterial({ color: "#17191d", roughness: 0.6, metalness: 0.5 }),
  }), []);

  useFrame(({ clock }) => {
    const blink = (Math.sin(clock.elapsedTime * 2.2) > 0.55 ? 3.2 : 0.25) * (0.35 + runtime.night);
    if (beaconMat.current) beaconMat.current.emissiveIntensity = blink;
    if (puddleMat.current) {
      puddleMat.current.opacity = 0.12 + runtime.wet * 0.72;
      puddleMat.current.roughness = 0.22 - runtime.wet * 0.16;
    }
    if (water.current) {
      water.current.rotation.z = clock.elapsedTime * 0.12;
      const m = water.current.material as THREE.MeshPhysicalMaterial;
      m.emissiveIntensity = 0.12 + runtime.night * 0.55;
    }
  });

  const f = CITY.fountain;
  return (
    <group>
      <Instanced geo={geos.ac} mat={mats.ac} transforms={ac} />
      <Instanced geo={geos.antenna} mat={mats.antenna} transforms={antennas} shadows={false} />
      <instancedMesh args={[geos.beacon, undefined, beacons.length]} frustumCulled={false}
        ref={el => { if (el && !el.userData.done) { beacons.forEach((m, i) => el.setMatrixAt(i, m)); el.instanceMatrix.needsUpdate = true; el.userData.done = true; } }}>
        <meshStandardMaterial ref={beaconMat} color="#ff2a2a" emissive="#ff2020" emissiveIntensity={1} />
      </instancedMesh>
      <instancedMesh args={[geos.puddle, undefined, puddles.length]} frustumCulled={false} receiveShadow
        ref={el => { if (el && !el.userData.done) { puddles.forEach((m, i) => el.setMatrixAt(i, m)); el.instanceMatrix.needsUpdate = true; el.userData.done = true; } }}>
        <meshPhysicalMaterial ref={puddleMat} color="#24384c" metalness={0.1} roughness={0.08} clearcoat={1} clearcoatRoughness={0.05}
          transparent opacity={0.15} envMapIntensity={2.2} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </instancedMesh>
      <Instanced geo={geos.drain} mat={mats.drain} transforms={drains} shadows={false} />
      {/* agua de la fuente existente */}
      <mesh ref={water} position={[f.x, 0.62, f.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[f.r - 0.35, 40]} />
        <meshPhysicalMaterial color="#1d5f8a" emissive="#1d7fb8" emissiveIntensity={0.2} roughness={0.06} metalness={0.1}
          clearcoat={1} transparent opacity={0.88} envMapIntensity={2} />
      </mesh>
    </group>
  );
}
