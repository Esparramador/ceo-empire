import { describe, expect, it } from "vitest";
import { BUSINESSES, MAIN_MISSIONS, NPC_CONFIGS } from "../lib/gameData";
import { GENERATORS } from "../engine/balance";
import { GENERATOR_WORLD, PRESTIGE_BUSINESS_ID, generatorMults, isUnlocked, unifiedOffline, unlocksFromMission, worldGlobalMult, type WorldSnapshot } from "./integration";

const snap = (p: Partial<WorldSnapshot> = {}): WorldSnapshot => ({ completedMissions: [], ownedBusinesses: {}, employees: 0, wantedLevel: 0, selectedCharacter: "formal", night: 0, ...p });

describe("integración idle ↔ mundo", () => {
  it("cada generador mapea a un negocio y NPC reales del mapa", () => {
    expect(GENERATOR_WORLD).toHaveLength(GENERATORS.length);
    for (const w of GENERATOR_WORLD) {
      expect(BUSINESSES.some(b => b.id === w.businessId)).toBe(true);
      expect(NPC_CONFIGS.some(n => n.id === w.npcId)).toBe(true);
      if (w.unlockMission) expect(MAIN_MISSIONS.some(m => m.id === w.unlockMission)).toBe(true);
    }
    const used = new Set(GENERATOR_WORLD.map(w => w.businessId));
    expect(used.size).toBe(8);
    expect(BUSINESSES.filter(b => !used.has(b.id)).map(b => b.id)).toEqual([PRESTIGE_BUSINESS_ID]);
  });
  it("desbloqueo por historia o por comprar el edificio", () => {
    expect(isUnlocked("guias", snap())).toBe(true);
    expect(isUnlocked("tiendas", snap())).toBe(false);
    expect(isUnlocked("tiendas", snap({ completedMissions: ["m2"] }))).toBe(true);
    expect(isUnlocked("tiendas", snap({ ownedBusinesses: { ecom: 1 } }))).toBe(true);
    expect(unlocksFromMission("m9")).toEqual(["tpv"]);
    expect(unlocksFromMission("m14")).toEqual(["prestige"]);
  });
  it("nivel de edificio, noche del club, empleados y policía multiplican", () => {
    expect(generatorMults(snap()).tiendas).toBe(0.5);
    expect(generatorMults(snap({ ownedBusinesses: { ecom: 3 } })).tiendas).toBeCloseTo(2.56);
    expect(generatorMults(snap({ ownedBusinesses: { club: 1 }, night: 1 })).tpv).toBe(2);
    expect(worldGlobalMult(snap({ employees: 6 }))).toBeCloseTo(1.6);
    expect(worldGlobalMult(snap({ wantedLevel: 4 }))).toBeCloseTo(0.8);
  });
  it("offline unificado suma negocios del mundo y respeta cap", () => {
    const r = unifiedOffline(snap({ ownedBusinesses: { cafe: 1 } }), 10, 100 * 3600, 2);
    expect(r.seconds).toBe(7200);
    expect(r.amount).toBeCloseTo((8 + 10) * 7200);
  });
});
