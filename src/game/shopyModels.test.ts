import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "public/assets/shopy3d");
const required = [
  "hq_shopy", "building_cafe", "building_ecom", "building_ai", "building_design",
  "building_marketing", "building_school", "building_apps", "building_empire",
  "club_diamante", "car_ceo", "car_taxi", "car_patrulla", "personaje_ceo",
  "npc_cliente", "manager_ia", "streetlight", "traffic_light", "bench",
  "trash_bin", "dumpster", "tree", "fountain",
];

describe("original Shopy 3D model pack", () => {
  it("contains every required model as a valid glTF", () => {
    const files = new Set(readdirSync(dir));
    for (const name of required) {
      expect(files.has(`${name}.gltf`), name).toBe(true);
      const path = join(dir, `${name}.gltf`);
      expect(statSync(path).size).toBeGreaterThan(5_000);
      expect(JSON.parse(readFileSync(path, "utf8")).asset.version).toBe("2.0");
    }
  });
  it("keeps the complete pack under 6 MB", () => {
    const total = required.reduce((sum, name) => sum + statSync(join(dir, `${name}.gltf`)).size, 0);
    expect(total).toBeLessThan(6_000_000);
  });
});
