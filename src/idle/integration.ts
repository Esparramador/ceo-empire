// Integración idle ↔ mundo construido: cada generador Shopy vive en un negocio
// real del mapa (BUSINESSES), se desbloquea con la historia y su ingreso se
// multiplica por el nivel del edificio, empleados y estado de la ciudad.
import { BUSINESSES, MAIN_MISSIONS, SIDE_MISSIONS, businessIncome, EMPLOYEE_BONUS, type Business } from "../lib/gameData";

export interface GeneratorWorld {
  generatorId: string;
  businessId: string;       // edificio real en el mapa
  unlockMission: string | null; // misión principal que lo desbloquea
  npcId: string;            // NPC del mundo vinculado
  place: string;            // descripción del lugar
}

/** 8 generadores → 8 de los 9 negocios del mapa. El 9º (Shopy Empire) es la Bolsa. */
export const GENERATOR_WORLD: GeneratorWorld[] = [
  { generatorId: "guias",   businessId: "cafe",      unlockMission: null,  npcId: "npc_elena",  place: "Cafetería Digital · showroom de guías" },
  { generatorId: "tiendas", businessId: "ecom",      unlockMission: "m2",  npcId: "npc_valeria", place: "E-commerce Hub" },
  { generatorId: "agentes", businessId: "ai",        unlockMission: "m7",  npcId: "npc_maria",  place: "Torre de IA" },
  { generatorId: "web",     businessId: "design",    unlockMission: "m3",  npcId: "npc_elena",  place: "Estudio de Diseño" },
  { generatorId: "seo",     businessId: "marketing", unlockMission: "m6",  npcId: "npc_garcia", place: "Agencia Marketing" },
  { generatorId: "tpv",     businessId: "club",      unlockMission: "m9",  npcId: "npc_vega",   place: "Club Diamante · TPV de sala" },
  { generatorId: "laser",   businessId: "school",    unlockMission: "m10", npcId: "npc_nico",   place: "Escuela de Código · taller láser" },
  { generatorId: "apps",    businessId: "apps",      unlockMission: "m11", npcId: "npc_maria",  place: "Fábrica de Apps" },
];
export const PRESTIGE_BUSINESS_ID = "empire"; // Shopy Empire = Salida a Bolsa
export const worldOf = (generatorId: string) => GENERATOR_WORLD.find(w => w.generatorId === generatorId)!;
export const generatorOfBusiness = (businessId: string) => GENERATOR_WORLD.find(w => w.businessId === businessId);
export const businessOf = (generatorId: string): Business => BUSINESSES.find(b => b.id === worldOf(generatorId).businessId)!;

export interface WorldSnapshot {
  completedMissions: string[];
  ownedBusinesses: Record<string, number>;
  employees: number;
  wantedLevel: number;
  selectedCharacter: string;
  night: number; // 0 día … 1 noche (runtime.night)
}

/** Desbloqueado por historia o por ser dueño del edificio: dos caminos, mismo mundo. */
export function isUnlocked(generatorId: string, w: Pick<WorldSnapshot, "completedMissions" | "ownedBusinesses">): boolean {
  const map = worldOf(generatorId);
  if (!map.unlockMission) return true;
  return w.completedMissions.includes(map.unlockMission) || (w.ownedBusinesses[map.businessId] ?? 0) > 0;
}
export function unlockHint(generatorId: string): string {
  const map = worldOf(generatorId);
  if (!map.unlockMission) return "Disponible desde el inicio";
  const m = MAIN_MISSIONS.find(x => x.id === map.unlockMission);
  const b = businessOf(generatorId);
  return `Completa «${m?.title}» o compra ${b.name} en el mapa`;
}
/** Multiplicador por generador: nivel del edificio real (Nv1 x1, Nv2 x1.6, Nv3 x2.56). */
export function generatorWorldMult(generatorId: string, w: WorldSnapshot): number {
  const lvl = w.ownedBusinesses[worldOf(generatorId).businessId] ?? 0;
  let m = lvl > 0 ? Math.pow(1.6, lvl - 1) : 0.5; // sin edificio: opera desde el HQ a media potencia
  if (generatorId === "tpv") m *= 1 + w.night;      // Club Diamante: x2 de noche, como en el juego base
  return m;
}
/** Multiplicador global del mundo: empleados contratados en la calle, personaje, policía. */
export function worldGlobalMult(w: WorldSnapshot): number {
  let m = 1 + w.employees * EMPLOYEE_BONUS;
  if (w.selectedCharacter === "crafter") m *= 1.1;
  if (w.wantedLevel >= 3) m *= 0.8; // presión policial: la ciudad se resiente
  return m;
}
export function generatorMults(w: WorldSnapshot): Record<string, number> {
  return Object.fromEntries(GENERATOR_WORLD.map(g => [g.generatorId, generatorWorldMult(g.generatorId, w)]));
}
/** Ingreso base de los negocios del mundo (el que ya pagaba Player cada segundo). */
export function worldBusinessIncomePerSec(w: WorldSnapshot): number {
  let total = 0;
  for (const b of BUSINESSES) {
    const lvl = w.ownedBusinesses[b.id];
    if (lvl) total += businessIncome(b, lvl) * (b.id === "club" ? 1 + w.night : 1);
  }
  total *= 1 + w.employees * EMPLOYEE_BONUS;
  if (w.selectedCharacter === "crafter") total *= 1.1;
  return total;
}
/** Offline unificado: negocios del mundo + generadores con manager, con cap. */
export function unifiedOffline(w: WorldSnapshot, idleManagedPerSec: number, elapsedSec: number, capHours: number) {
  const seconds = Math.max(0, Math.min(elapsedSec, capHours * 3600));
  const worldPerSec = worldBusinessIncomePerSec({ ...w, night: 0.5 }); // media día/noche
  return { seconds, amount: (worldPerSec + idleManagedPerSec) * seconds, worldPerSec };
}
/** Qué desbloquea cada misión principal en la capa idle (para avisos al completar). */
export function unlocksFromMission(missionId: string): string[] {
  const gens = GENERATOR_WORLD.filter(g => g.unlockMission === missionId).map(g => g.generatorId);
  if (missionId === "m14") gens.push("prestige");
  return gens;
}
export const SIDE_MISSION_BOOST = { minutes: 10, mult: 2 }; // secundarias = evento boost
export const isSideMission = (id: string) => SIDE_MISSIONS.some(m => m.id === id);
