// Modelos 3D originales Shopy Crafter (tools/build_shopy_models.py -> GLB).
// Se colocan sobre los edificios/lugares ya construidos sin cambiar colisiones,
// misiones ni marcadores: la ciudad Blender sigue debajo como fallback visual.
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BUSINESSES, PLACES } from "../lib/gameData";
import { shopyModel } from "../lib/assets";
import { CITY, groundHeight } from "../lib/city";
import { enhanceObject } from "./visuals";

export function ShopyGlb({ name, position, rotation = [0, 0, 0], scale = [1, 1, 1] }: {
  name: string; position: [number, number, number];
  rotation?: [number, number, number]; scale?: [number, number, number];
}) {
  const { scene } = useGLTF(shopyModel(name));
  const obj = useMemo(() => {
    const c = scene.clone(true);
    c.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
    });
    enhanceObject(c);
    return c;
  }, [scene]);
  return <primitive object={obj} position={position} rotation={rotation} scale={scale} />;
}

const BUILDING_MODEL: Record<string, string> = {
  cafe: "building_cafe", ecom: "building_ecom", ai: "building_ai", design: "building_design",
  marketing: "building_marketing", school: "building_school", apps: "building_apps", empire: "building_empire",
};

function facingRotation(b: (typeof BUSINESSES)[number]) {
  const dx = b.pos[0] - b.building.x, dz = b.pos[2] - b.building.z;
  // Model entrance faces +Z; rotate it toward the existing purchase marker.
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? Math.PI / 2 : -Math.PI / 2;
  return dz > 0 ? 0 : Math.PI;
}

export function ShopyModels() {
  return (
    <group>
      {/* HQ: new Shopy tower shell over the existing HQ footprint/height */}
      <ShopyGlb name="hq_shopy" position={[PLACES.hq.x, 0.15, PLACES.hq.z]}
        scale={[20.6 / 17, PLACES.hq.h / 40, 20.6 / 17]} />
      {/* Eight differentiated business buildings */}
      {BUSINESSES.filter(b => b.id !== "club").map(b => (
        <ShopyGlb key={b.id} name={BUILDING_MODEL[b.id]}
          position={[b.building.x, 0.15, b.building.z]}
          rotation={[0, facingRotation(b), 0]}
          scale={[(b.building.w + 0.8) / 10.7, b.building.h / 20, (b.building.d + 0.8) / 10.7]} />
      ))}
      {/* Club Diamante facade, entrance toward terrace/marker (-Z) */}
      <ShopyGlb name="club_diamante"
        position={[PLACES.club.facade.x, 0.15, PLACES.club.facade.z]}
        rotation={[0, Math.PI, 0]} scale={[1, 1, 1]} />
      {/* Plaza fountain and service dumpsters */}
      <ShopyGlb name="fountain" position={[CITY.fountain.x, 0.16, CITY.fountain.z]} scale={[0.98, 0.98, 0.98]} />
      {([[-14, 24, 0.2], [14, -24, -0.2], [-52, 14, Math.PI / 2], [52, -14, -Math.PI / 2]] as const).map(([x, z, r], i) => (
        <ShopyGlb key={i} name="dumpster" position={[x, groundHeight(x, z), z]} rotation={[0, r, 0]} />
      ))}
    </group>
  );
}

["hq_shopy", "club_diamante", "fountain", "dumpster", ...Object.values(BUILDING_MODEL)]
  .forEach(n => useGLTF.preload(shopyModel(n)));
