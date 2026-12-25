// Estado idle compartido entre el mundo 3D (IdleWorld) y el panel (IdleLayer).
// Caja ÚNICA: el dinero es el del juego base (useGame.money). Cada operación
// idle se ejecuta con cash = dinero del mundo y el diferencial se aplica ahí.
import { create } from "zustand";
import { GENERATORS } from "../engine/balance";
import {
  buy, buyUpgrade, claimMission, clickHq, collect, deserialize, freshState, hireManager,
  incomePerSecond, migrateLegacy, offlineCapHours, prestige, serialize, tick, type IdleState,
} from "../engine/economy";
import { useGame } from "../lib/gameStore";
import { runtime } from "../lib/world";
import { generatorMults, isUnlocked, unifiedOffline, worldGlobalMult, worldOf, type WorldSnapshot } from "./integration";
import { BUSINESSES } from "../lib/gameData";
import { sfx } from "../lib/audio";
import { spawnEffect } from "../game/Effects";
import * as THREE from "three";

function fxAtGenerator(id: string, kind: "cash" | "confetti") {
  const biz = BUSINESSES.find(b => b.id === worldOf(id).businessId);
  const gen = GENERATORS.find(g => g.id === id);
  if (biz) spawnEffect(kind, new THREE.Vector3(biz.pos[0], 1.5, biz.pos[2]), gen?.color ?? "#ffd700", 26, 1.1);
}

const SAVE = "ceo-empire-idle-v1", BACKUP = "ceo-empire-idle-v1-backup";
const LEGACY = "ceo-empire-save-v3", LEGACY_BACKUP = "ceo-empire-legacy-backup";

export function worldSnapshot(): WorldSnapshot {
  const g = useGame.getState();
  return {
    completedMissions: g.completedMissions, ownedBusinesses: g.ownedBusinesses,
    employees: g.employees, wantedLevel: g.wantedLevel,
    selectedCharacter: g.selectedCharacter, night: runtime.night,
  };
}
function withWorld(s: IdleState): IdleState {
  const w = worldSnapshot();
  return { ...s, cash: useGame.getState().money, worldMult: worldGlobalMult(w), generatorMult: generatorMults(w) };
}
/** Aplica el diferencial de caja al dinero del mundo y devuelve estado sincronizado. */
function settle(before: IdleState, after: IdleState): IdleState {
  const diff = after.cash - before.cash;
  if (diff > 0) useGame.getState().addMoney(Math.round(diff), true);
  else if (diff < 0) useGame.setState(st => ({ money: Math.max(0, st.money + Math.round(diff)) }));
  return { ...after, cash: useGame.getState().money };
}

function loadInitial(): IdleState {
  try {
    const legacyRaw = localStorage.getItem(LEGACY);
    if (legacyRaw && !localStorage.getItem(LEGACY_BACKUP)) localStorage.setItem(LEGACY_BACKUP, legacyRaw);
    const saved = deserialize(localStorage.getItem(SAVE)) || deserialize(localStorage.getItem(BACKUP));
    if (saved) return saved;
    const migrated = migrateLegacy(legacyRaw);
    if (migrated) return migrated;
  } catch { /* sin almacenamiento */ }
  return freshState();
}

interface IdleStore {
  idle: IdleState;
  offline: { amount: number; seconds: number } | null;
  init(): void;
  tickIdle(dt: number): void;
  save(): void;
  buyGen(id: string, amount: number): boolean;
  collectGen(id: string): number;
  hire(id: string): boolean;
  upgrade(id: string): boolean;
  claim(id: string): boolean;
  click(): number;
  doPrestige(spec: string): { ok: boolean; gain: number };
  claimOffline(mult?: number): void;
  boost(minutes: number): void;
  resetIdle(): void;
}

let inited = false;
export const useIdle = create<IdleStore>((set, get) => ({
  idle: freshState(),
  offline: null,
  init: () => {
    if (inited) return; inited = true;
    const loaded = loadInitial();
    const w = worldSnapshot();
    const synced = { ...loaded, worldMult: worldGlobalMult(w), generatorMult: generatorMults(w) };
    const elapsed = (Date.now() - loaded.lastSeen) / 1000;
    const off = elapsed > 120
      ? unifiedOffline(w, incomePerSecond(synced, Date.now(), true), elapsed, offlineCapHours(loaded))
      : { amount: 0, seconds: 0 };
    set({ idle: { ...loaded, lastSeen: Date.now() }, offline: off.amount > 50 ? off : null });
  },
  tickIdle: (dt) => {
    const before = withWorld(get().idle);
    const after = tick(before, dt);
    set({ idle: settle(before, after) });
  },
  save: () => {
    try {
      const old = localStorage.getItem(SAVE);
      if (old) localStorage.setItem(BACKUP, old);
      const { worldMult: _w, generatorMult: _g, ...persist } = get().idle;
      void _w; void _g;
      localStorage.setItem(SAVE, serialize({ ...persist, lastSeen: Date.now() } as IdleState));
    } catch { /* sin almacenamiento */ }
  },
  buyGen: (id, amount) => {
    if (!isUnlocked(id, worldSnapshot())) return false;
    const before = withWorld(get().idle);
    const r = buy(before, id, amount);
    if (r.ok) { set({ idle: settle(before, r.state) }); get().save(); sfx.buy(); fxAtGenerator(id, "cash"); }
    return r.ok;
  },
  collectGen: (id) => {
    const before = withWorld(get().idle);
    const r = collect(before, id);
    if (r.amount > 0) { set({ idle: settle(before, r.state) }); sfx.collect(); fxAtGenerator(id, "cash"); if (navigator.vibrate) navigator.vibrate(25); }
    return r.amount;
  },
  hire: (id) => {
    const before = withWorld(get().idle);
    const r = hireManager(before, id);
    if (r.ok) { set({ idle: settle(before, r.state) }); get().save(); sfx.manager(); fxAtGenerator(id, "confetti"); }
    return r.ok;
  },
  upgrade: (id) => {
    const before = withWorld(get().idle);
    const r = buyUpgrade(before, id);
    if (r.ok) { set({ idle: settle(before, r.state) }); get().save(); sfx.levelUp(); }
    return r.ok;
  },
  claim: (id) => {
    const before = withWorld(get().idle);
    const r = claimMission(before, id);
    if (r.ok) { set({ idle: settle(before, r.state) }); sfx.bigCash(); }
    return r.ok;
  },
  click: () => {
    const before = withWorld(get().idle);
    const r = clickHq(before);
    let s = r.state;
    if (s.onboardingStep === 0 && s.clicks >= 3) s = { ...s, cash: s.cash + 15, onboardingStep: 1 };
    set({ idle: settle(before, s) });
    return r.amount;
  },
  doPrestige: (spec) => {
    const before = withWorld(get().idle);
    const r = prestige(before, spec);
    // Prestigio resetea la capa idle; el mundo (negocios, misiones, empleados) se conserva.
    if (r.ok) { set({ idle: { ...r.state, cash: useGame.getState().money } }); get().save(); sfx.victory(); }
    return { ok: r.ok, gain: r.gain };
  },
  claimOffline: (mult = 1) => {
    const off = get().offline; if (!off) return;
    useGame.getState().addMoney(Math.round(off.amount * mult), true);
    sfx.bigCash();
    set(s => ({ offline: null, idle: { ...s.idle, lifetime: s.idle.lifetime + off.amount * mult, runLifetime: s.idle.runLifetime + off.amount * mult, lastSeen: Date.now() } }));
    get().save();
  },
  boost: (minutes) => set(s => ({ idle: { ...s.idle, boostUntil: Date.now() + minutes * 60 * 1000 } })),
  resetIdle: () => { try { localStorage.removeItem(SAVE); localStorage.removeItem(BACKUP); } catch { /* noop */ } set({ idle: freshState(), offline: null }); },
}));

/** Ingreso idle/s con multiplicadores del mundo actuales (para HUD). */
export function idleIncomePerSec(): number {
  const s = useIdle.getState().idle;
  const w = worldSnapshot();
  return incomePerSecond({ ...s, worldMult: worldGlobalMult(w), generatorMult: generatorMults(w) });
}
export const generatorName = (id: string) => GENERATORS.find(g => g.id === id)?.name ?? id;
