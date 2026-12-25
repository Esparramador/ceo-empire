import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { classifyMaterial, detailTexture, enhanceMaterial, QUALITY } from "./visuals";
import { weatherAt } from "./Atmosphere";

describe("clasificación PBR por material del GLB", () => {
  it("ciudad, coches y personajes", () => {
    expect(classifyMaterial("facade_glass")).toBe("facade");
    expect(classifyMaterial("asphalt")).toBe("asphalt");
    expect(classifyMaterial("paint_rosso_ceo")).toBe("carPaint");
    expect(classifyMaterial("paint_white")).toBe("paintRoad");
    expect(classifyMaterial("glass")).toBe("glass");
    expect(classifyMaterial("skin_#e8b996")).toBe("skin");
    expect(classifyMaterial("suit_#15161a")).toBe("fabric");
    expect(classifyMaterial("leaf_dark")).toBe("foliage");
    expect(classifyMaterial("lamp_bulb")).toBe("light");
  });

  it("pintura de coche gana clearcoat y asfalto microdetalle", () => {
    const paint = enhanceMaterial(new THREE.MeshStandardMaterial({ name: "paint_rosso_ceo", color: "#c00" })) as THREE.MeshPhysicalMaterial;
    expect(paint.isMeshPhysicalMaterial).toBe(true);
    expect(paint.clearcoat).toBe(1);
    const asphalt = enhanceMaterial(new THREE.MeshStandardMaterial({ name: "asphalt" })) as THREE.MeshStandardMaterial;
    expect(asphalt.bumpMap).toBe(detailTexture("grain"));
    expect(asphalt.roughness).toBeLessThan(0.85);
  });

  it("perfil de calidad coherente", () => {
    expect(QUALITY.dpr[1]).toBeGreaterThanOrEqual(QUALITY.dpr[0]);
    expect(QUALITY.shadowMap).toBeGreaterThanOrEqual(1024);
  });
});

describe("clima", () => {
  it("chubasco periódico con entrada suave", () => {
    expect(weatherAt(10)).toBe(0);
    expect(weatherAt(103)).toBeGreaterThan(0);
    expect(weatherAt(103)).toBeLessThan(1);
    expect(weatherAt(115)).toBe(1);
    expect(weatherAt(140)).toBe(0);
  });
});
