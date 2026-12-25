// Atmósfera viva: motas de polvo/luciérnagas según hora, chubascos periódicos
// con suelo mojado reflectante y salpicadura ambiental. Pool fijo, sigue al
// jugador, se apaga en calidad baja / movimiento reducido.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { runtime } from "../lib/world";
import { QUALITY, setWetness } from "./visuals";
import { spawnEffect } from "./Effects";

const forced = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("weather") : null;

export function weatherAt(clock: number): number {
  if (forced === "rain") return 1;
  if (forced === "clear") return 0;
  // chubasco de ~28 s cada 150 s, con entrada/salida suave
  const t = clock % 150;
  if (t < 100 || t > 132) return 0;
  if (t < 106) return (t - 100) / 6;
  if (t > 126) return (132 - t) / 6;
  return 1;
}

function streakTexture() {
  const w = 8, h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = Math.abs(x - w / 2) / (w / 2);
    const a = Math.max(0, 1 - dx) * Math.sin((y / h) * Math.PI);
    const i = (y * w + x) * 4;
    data[i] = 190; data[i + 1] = 215; data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, w, h);
  t.needsUpdate = true;
  return t;
}

export function Atmosphere() {
  const motes = useRef<THREE.Points>(null!);
  const rain = useRef<THREE.Points>(null!);
  const wet = useRef(forced === "rain" ? 1 : 0);
  const splashAcc = useRef(0);
  const moteGeo = useMemo(() => {
    const n = QUALITY.particles;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 70; p[i * 3 + 1] = Math.random() * 16; p[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    return g;
  }, []);
  const rainGeo = useMemo(() => {
    const n = Math.max(1, QUALITY.rain);
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 55; p[i * 3 + 1] = Math.random() * 28; p[i * 3 + 2] = (Math.random() - 0.5) * 55; }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 200);
    return g;
  }, []);
  const rainTex = useMemo(streakTexture, []);

  useFrame(({ clock }, dt) => {
    const d = Math.min(dt, 0.05);
    const p = runtime.player.pos;
    const target = QUALITY.rain === 0 ? 0 : weatherAt(runtime.clock);
    wet.current += (target - wet.current) * Math.min(1, d * (target > wet.current ? 0.25 : 0.08));
    runtime.weather = target;
    runtime.wet = wet.current;
    setWetness(wet.current);

    if (motes.current) {
      motes.current.position.set(p.x, 0, p.z);
      motes.current.rotation.y = clock.elapsedTime * 0.008;
      const mat = motes.current.material as THREE.PointsMaterial;
      mat.opacity = QUALITY.reducedMotion ? 0.12 : 0.16 + runtime.night * 0.4;
      mat.color.set(runtime.night > 0.5 ? "#ffd98a" : "#fff4d6");
      mat.size = 0.07 + runtime.night * 0.06;
    }
    if (rain.current) {
      rain.current.visible = target > 0.02;
      rain.current.position.set(p.x, 0, p.z);
      const attr = rainGeo.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const fall = 26 * d;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= fall;
        arr[i] += d * 3.2; // viento
        if (arr[i + 1] < 0) { arr[i + 1] = 24 + Math.random() * 6; arr[i] = (Math.random() - 0.5) * 55; arr[i + 2] = (Math.random() - 0.5) * 55; }
        if (arr[i] > 28) arr[i] = -28;
      }
      attr.needsUpdate = true;
      (rain.current.material as THREE.PointsMaterial).opacity = 0.5 * target;
      if (target > 0.5 && QUALITY.tier === "high") {
        splashAcc.current += d;
        if (splashAcc.current > 0.12) {
          splashAcc.current = 0;
          spawnEffect("splash", new THREE.Vector3(p.x + (Math.random() - 0.5) * 18, 0.05, p.z + (Math.random() - 0.5) * 18), "#bcd8ff", 3, 0.5);
        }
      }
    }
  });

  return (
    <>
      <points ref={motes} geometry={moteGeo} frustumCulled={false}>
        <pointsMaterial size={0.09} color="#fff4d6" transparent opacity={0.25} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
      {QUALITY.rain > 0 && (
        <points ref={rain} geometry={rainGeo} frustumCulled={false} visible={false}>
          <pointsMaterial size={0.85} map={rainTex} color="#cfe4ff" transparent opacity={0} depthWrite={false} sizeAttenuation />
        </points>
      )}
    </>
  );
}
