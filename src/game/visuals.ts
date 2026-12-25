// ─────────────────────────────────────────────────────────────────────────────
// Pasada visual runtime sobre los GLB construidos (sin regenerar Blender):
// clasificación PBR por nombre de material, microdetalle procedural
// (bump de asfalto/hormigón/tela/metal), pintura de coche con clearcoat,
// cristal físico y perfil de calidad adaptativo para móvil.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from "three";

export type QualityTier = "low" | "medium" | "high";
export interface QualityProfile {
  tier: QualityTier;
  dpr: [number, number];
  shadowMap: number;
  shadowRadius: number;
  particles: number;
  rain: number;
  stars: number;
  streetLights: number;
  environmentResolution: number;
  fogFar: number;
  antialias: boolean;
  reducedMotion: boolean;
}

function detectTier(): QualityTier {
  if (typeof window === "undefined") return "medium";
  const forced = new URLSearchParams(window.location.search).get("quality");
  if (forced === "low" || forced === "medium" || forced === "high") return forced;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia?.("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 820;
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  if ((coarse && small && (cores <= 4 || memory <= 3)) || cores <= 2) return "low";
  if (coarse || small || cores <= 6) return "medium";
  return "high";
}

export const QUALITY: QualityProfile = (() => {
  const tier = detectTier();
  const reducedMotion = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (tier === "low") return { tier, dpr: [0.75, 1.15], shadowMap: 1024, shadowRadius: 2, particles: 180, rain: 0, stars: 900, streetLights: 3, environmentResolution: 128, fogFar: 250, antialias: false, reducedMotion };
  if (tier === "medium") return { tier, dpr: [1, 1.5], shadowMap: 1536, shadowRadius: 3, particles: 420, rain: 650, stars: 1800, streetLights: 5, environmentResolution: 192, fogFar: 310, antialias: true, reducedMotion };
  return { tier, dpr: [1, 1.9], shadowMap: 2048, shadowRadius: 4, particles: 800, rain: 1300, stars: 3000, streetLights: 7, environmentResolution: 256, fogFar: 360, antialias: true, reducedMotion };
})();

// ── Microdetalle procedural (DataTexture: sin DOM, testeable) ───────────────
const texCache = new Map<string, THREE.DataTexture>();
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function detailTexture(kind: "grain" | "fabric" | "brushed" | "leaf"): THREE.DataTexture {
  const hit = texCache.get(kind);
  if (hit) return hit;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rnd = seeded(kind === "grain" ? 42 : kind === "fabric" ? 77 : kind === "brushed" ? 99 : 123);
  // value-noise en dos octavas para que no parezca ruido de TV
  const grid = (n: number) => Array.from({ length: n * n }, () => rnd());
  const g1 = grid(16), g2 = grid(32);
  const sample = (g: number[], n: number, x: number, y: number) => {
    const fx = (x / size) * n, fy = (y / size) * n;
    const x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n;
    const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (g[y0 * n + x0] * (1 - sx) + g[y0 * n + x1] * sx) * (1 - sy)
      + (g[y1 * n + x0] * (1 - sx) + g[y1 * n + x1] * sx) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = sample(g1, 16, x, y) * 0.65 + sample(g2, 32, x, y) * 0.35;
    if (kind === "fabric") v = 0.45 + 0.3 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2) + v * 0.25;
    if (kind === "brushed") v = 0.55 + 0.35 * sample(g2, 32, x, Math.floor(y / 8) * 8) + (rnd() - 0.5) * 0.08;
    if (kind === "leaf") v = 0.35 + v * 0.65 * (0.7 + 0.3 * Math.sin((x + y) * 0.7));
    const b = Math.max(0, Math.min(255, Math.round(v * 255)));
    const i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = b; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  texCache.set(kind, t);
  return t;
}

export type MaterialClass =
  | "facade" | "storefront" | "asphalt" | "pavement" | "grass" | "paintRoad"
  | "carPaint" | "glass" | "chrome" | "tire" | "leather" | "light"
  | "skin" | "fabric" | "hair" | "metal" | "foliage" | "wood" | "generic";

export function classifyMaterial(name: string): MaterialClass {
  const n = name.toLowerCase();
  if (n.startsWith("facade_")) return "facade";
  if (n === "storefront") return "storefront";
  if (n === "asphalt") return "asphalt";
  if (["sidewalk", "plaza", "curb", "concrete", "roof", "rooftop", "planter", "fountain_stone"].includes(n)) return "pavement";
  if (n === "grass") return "grass";
  if (n.startsWith("paint_") && (n.includes("white") || n.includes("yellow"))) return "paintRoad";
  if (n.startsWith("paint_") || n.startsWith("tone_")) return "carPaint";
  if (n === "glass") return "glass";
  if (n === "chrome" || n.startsWith("rim_") || n === "steel" || n === "gold" || n === "brake_disc") return "chrome";
  if (n === "tire") return "tire";
  if (n === "leather") return "leather";
  if (/headlight|taillight|lamp_bulb|signal_|glow|beacon|eye/.test(n)) return "light";
  if (n.startsWith("skin_")) return "skin";
  if (/^(suit|shirt|pants|cape)_/.test(n) || n === "cape_red") return "fabric";
  if (n.startsWith("hair_")) return "hair";
  if (/pole_metal|bin_green|hydrant|signal_black|trim|underbody|black/.test(n)) return "metal";
  if (/leaf|bush/.test(n)) return "foliage";
  if (/bark|bench_wood/.test(n)) return "wood";
  return "generic";
}

const wetMaterials = new Set<THREE.MeshStandardMaterial>();
/** Asfalto/aceras se vuelven reflectantes con la lluvia (runtime.wet 0..1). */
export function setWetness(wet: number) {
  for (const m of wetMaterials) {
    const base = (m.userData.dryRoughness as number) ?? 0.85;
    m.roughness = THREE.MathUtils.lerp(base, 0.18, wet);
    m.envMapIntensity = THREE.MathUtils.lerp(0.7, 1.9, wet);
  }
}

function toPhysical(std: THREE.MeshStandardMaterial): THREE.MeshPhysicalMaterial {
  const p = new THREE.MeshPhysicalMaterial();
  // MeshPhysicalMaterial.copy espera campos físicos que el estándar no tiene
  p.name = std.name;
  p.color.copy(std.color);
  p.roughness = std.roughness; p.metalness = std.metalness;
  p.map = std.map; p.roughnessMap = std.roughnessMap; p.metalnessMap = std.metalnessMap;
  p.normalMap = std.normalMap; p.normalScale.copy(std.normalScale);
  p.bumpMap = std.bumpMap; p.bumpScale = std.bumpScale;
  p.emissive.copy(std.emissive); p.emissiveMap = std.emissiveMap; p.emissiveIntensity = std.emissiveIntensity;
  p.aoMap = std.aoMap; p.aoMapIntensity = std.aoMapIntensity;
  p.alphaMap = std.alphaMap; p.transparent = std.transparent; p.opacity = std.opacity;
  p.side = std.side; p.envMapIntensity = std.envMapIntensity;
  p.polygonOffset = std.polygonOffset; p.polygonOffsetFactor = std.polygonOffsetFactor;
  return p;
}

export function enhanceMaterial(mat: THREE.Material): THREE.Material {
  const std = mat as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial || std.userData.ceoEnhanced) return mat;
  const cls = classifyMaterial(std.name);
  let out: THREE.MeshStandardMaterial = std;
  if (cls === "carPaint" || cls === "glass" || cls === "storefront" || cls === "skin") {
    out = toPhysical(std);
    const p = out as THREE.MeshPhysicalMaterial;
    if (cls === "carPaint") { p.clearcoat = 1; p.clearcoatRoughness = 0.08; p.metalness = 0.55; p.roughness = Math.min(p.roughness, 0.34); p.envMapIntensity = 1.6; }
    if (cls === "glass") { p.clearcoat = 1; p.clearcoatRoughness = 0.04; p.metalness = 0.1; p.roughness = 0.05; p.transparent = true; p.opacity = 0.82; p.envMapIntensity = 2.1; }
    if (cls === "storefront") { p.clearcoat = 0.8; p.clearcoatRoughness = 0.1; p.metalness = 0.35; p.roughness = 0.12; p.envMapIntensity = 1.8; }
    if (cls === "skin") { p.sheen = 0.35; p.sheenRoughness = 0.6; p.sheenColor = new THREE.Color("#ffb28a"); p.roughness = 0.58; p.envMapIntensity = 0.55; }
  } else {
    switch (cls) {
      case "facade": out.envMapIntensity = 1.15; if (!out.bumpMap) { out.bumpMap = detailTexture("grain"); out.bumpScale = 0.35; } break;
      case "asphalt": out.roughness = 0.78; out.metalness = 0.04; out.envMapIntensity = 0.7; out.bumpMap = detailTexture("grain"); out.bumpScale = 0.9; wetMaterials.add(out); out.userData.dryRoughness = out.roughness; break;
      case "pavement": out.roughness = Math.min(out.roughness, 0.82); out.envMapIntensity = 0.65; out.bumpMap = detailTexture("grain"); out.bumpScale = 0.55; wetMaterials.add(out); out.userData.dryRoughness = out.roughness; break;
      case "grass": out.roughness = 0.96; out.bumpMap = detailTexture("leaf"); out.bumpScale = 0.7; break;
      case "paintRoad": out.roughness = 0.55; out.envMapIntensity = 0.8; out.polygonOffset = true; out.polygonOffsetFactor = -2; break;
      case "chrome": out.metalness = 1; out.roughness = Math.min(out.roughness, 0.22); out.envMapIntensity = 1.9; out.bumpMap = detailTexture("brushed"); out.bumpScale = 0.12; break;
      case "tire": out.roughness = 0.94; out.bumpMap = detailTexture("grain"); out.bumpScale = 0.8; break;
      case "leather": out.roughness = 0.55; out.envMapIntensity = 0.8; out.bumpMap = detailTexture("fabric"); out.bumpScale = 0.35; break;
      case "light": out.envMapIntensity = 1.2; break;
      case "fabric": out.roughness = Math.max(out.roughness, 0.78); out.envMapIntensity = 0.45; out.bumpMap = detailTexture("fabric"); out.bumpScale = 0.3; break;
      case "hair": out.roughness = 0.82; out.envMapIntensity = 0.7; out.bumpMap = detailTexture("brushed"); out.bumpScale = 0.25; break;
      case "metal": out.metalness = Math.max(out.metalness, 0.65); out.roughness = Math.min(Math.max(out.roughness, 0.28), 0.55); out.envMapIntensity = 1.25; out.bumpMap = detailTexture("brushed"); out.bumpScale = 0.15; break;
      case "foliage": out.roughness = 0.92; out.envMapIntensity = 0.4; out.bumpMap = detailTexture("leaf"); out.bumpScale = 0.8; break;
      case "wood": out.roughness = 0.78; out.bumpMap = detailTexture("brushed"); out.bumpScale = 0.45; break;
      default: out.envMapIntensity = Math.max(out.envMapIntensity, 0.75); break;
    }
  }
  if (out.map) out.map.anisotropy = QUALITY.tier === "low" ? 4 : 8;
  out.userData.ceoEnhanced = true;
  out.needsUpdate = true;
  return out;
}

/** Recorre un GLB y mejora materiales in situ (sustituye por físicos si toca). */
export function enhanceObject(root: THREE.Object3D, opts?: { shadows?: boolean }): THREE.Object3D {
  root.traverse(o => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (opts?.shadows !== false) { mesh.castShadow = true; mesh.receiveShadow = true; }
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(enhanceMaterial)
      : enhanceMaterial(mesh.material);
  });
  return root;
}
