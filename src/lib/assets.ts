// Asset URLs. Everything under `generated/` is produced by `npm run build:assets`
// (Blender, see blender/). Paths honour Vite's BASE_URL so the game also works
// when served from a sub-path.
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const asset = (p: string) => `${BASE}/assets/${p}`;

export const CITY_MODEL = asset("generated/city/city.glb");
/** Original Shopy Crafter glTF pack (tools/build_shopy_models.py). */
export const shopyModel = (id: string) => asset(`shopy3d/${id}.gltf`);
const SHOPY_VEHICLES: Record<string,string> = { rosso_ceo:"car_ceo", taxi_crafter:"car_taxi", patrulla:"car_patrulla" };
const SHOPY_PROPS = new Set(["streetlight","traffic_light","bench","trash_bin","tree"]);
export const vehicleModel = (id: string) => SHOPY_VEHICLES[id] ? shopyModel(SHOPY_VEHICLES[id]) : asset(`generated/vehicles/${id}.glb`);
export const propModel = (id: string) => SHOPY_PROPS.has(id) ? shopyModel(id) : asset(`generated/props/${id}.glb`);
