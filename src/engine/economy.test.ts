import { describe, expect, it } from "vitest";
import { bulkCost, buy, claimOffline, collect, deserialize, freshState, hireManager, incomePerSecond, maxAffordable, migrateLegacy, offlineCapHours, prestige, serialize, tick } from "./economy";

describe("motor idle",()=>{
 it("coste geométrico x10",()=>{const s=freshState(0);expect(bulkCost(s,"guias",1)).toBe(15);expect(bulkCost(s,"guias",10)).toBeGreaterThan(150);});
 it("compra nunca deja negativo",()=>{const s=freshState(0);s.cash=100;const r=buy(s,"guias",10);expect(r.ok).toBe(false);expect(r.state.cash).toBe(100);});
 it("manager automatiza y sin manager espera cobro",()=>{let s=freshState(0);s.cash=10000;s=buy(s,"guias",1).state;s=tick(s,2,2000);expect(s.cash).toBe(9985);const collected=collect(s,"guias");expect(collected.amount).toBeCloseTo(1.1);s=collected.state;s=hireManager(s,"guias").state;const before=s.cash;s=tick(s,10,12000);expect(s.cash-before).toBeCloseTo(10);});
 it("offline respeta cap",()=>{let s=freshState(0);s.units.guias=10;s.managers=["guias"];s.lastSeen=0;const r=claimOffline(s,100*3600*1000);expect(r.seconds).toBe(offlineCapHours(s)*3600);expect(r.amount).toBe(72000);});
 it("prestigio conserva ASH y logros",()=>{const s=freshState(0);s.runLifetime=1e9;s.lifetime=1e9;s.achievements=["a-rich"];const r=prestige(s,"ecommerce");expect(r.ok).toBe(true);expect(r.gain).toBe(150);expect(r.state.ash).toBe(150);expect(r.state.cash).toBe(15);expect(r.state.achievements).toContain("a-rich");});
 it("guardado checksum y migración legacy sin borrar",()=>{const s=freshState(0);s.cash=123;expect(deserialize(serialize(s))?.cash).toBe(123);expect(deserialize(serialize(s).replace("123","999"))).toBeNull();const legacy=migrateLegacy(JSON.stringify({version:3,money:1000,totalEarned:5000,employees:2,ownedBusinesses:{a:2}}),0);expect(legacy?.cash).toBe(13000);expect(legacy?.lifetime).toBe(5000);});
 it("ingreso y compra máxima coherentes",()=>{const s=freshState(0);s.cash=100000;s.units.tiendas=10;s.units.agentes=1;expect(incomePerSecond(s,0)).toBeGreaterThan(50);expect(maxAffordable(s,"guias")).toBeGreaterThan(10);});
});
