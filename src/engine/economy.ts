import { ACHIEVEMENTS, GENERATORS, GROWTH, MILESTONES, MISSIONS, UPGRADES } from "./balance";

export interface IdleState {
  version:1; cash:number; lifetime:number; runLifetime:number; ash:number; prestiges:number;
  units:Record<string,number>; progress:Record<string,number>; managers:string[]; upgrades:string[];
  missionsClaimed:string[]; achievements:string[]; clicks:number; startedAt:number; lastSeen:number;
  boostUntil:number; onboardingStep:number; specialization:string|null; legacyBonus?:number;
  worldMult?:number; generatorMult?:Record<string,number>; // capa mundo (integration.ts), no se persiste como progreso
}
export const freshState=(now=Date.now()):IdleState=>({version:1,cash:15,lifetime:0,runLifetime:0,ash:0,prestiges:0,units:{},progress:{},managers:[],upgrades:[],missionsClaimed:[],achievements:[],clicks:0,startedAt:now,lastSeen:now,boostUntil:0,onboardingStep:0,specialization:null});
const gen=(id:string)=>GENERATORS.find(g=>g.id===id)!;
export const totalUnits=(s:IdleState)=>Object.values(s.units).reduce((a,b)=>a+b,0);
export function metric(s:IdleState,m:string){return m==="lifetime"?s.lifetime:m==="units"?totalUnits(s):m==="managers"?s.managers.length:m==="clicks"?s.clicks:s.prestiges;}
export function costMultiplier(s:IdleState){return s.upgrades.includes("contable")?0.9:1;}
export function bulkCost(s:IdleState,id:string,k:number){const g=gen(id),n=s.units[id]||0;return Math.ceil(g.baseCost*Math.pow(GROWTH,n)*(Math.pow(GROWTH,k)-1)/(GROWTH-1)*costMultiplier(s));}
export function maxAffordable(s:IdleState,id:string){let k=0;while(k<1000&&bulkCost(s,id,k+1)<=s.cash)k++;return k;}
export function milestoneMult(units:number){return Math.pow(2,MILESTONES.filter(m=>units>=m).length);}
export function synergyMult(s:IdleState,id:string){
 let m=1;const has=(x:string)=>(s.units[x]||0)>0;
 if((id==="tiendas"||id==="agentes")&&has("tiendas")&&has("agentes"))m*=2;
 if((id==="web"||id==="seo")&&has("web")&&has("seo"))m*=2;
 if(id==="tpv"&&has("agentes"))m*=2.5;
 if(id==="guias"&&has("laser"))m*=2;
 if(id!=="apps"&&has("apps"))m*=1+0.25*s.managers.filter(x=>x!=="apps").length;
 return m;
}
export function globalMult(s:IdleState,now=Date.now()){
 let m=(1+0.02*s.ash)*(s.worldMult??1); m*=1+0.01*s.achievements.length;
 for(const u of UPGRADES)if(u.kind==="global"&&s.upgrades.includes(u.id))m*=u.value;
 if(s.upgrades.includes("directora"))m*=1; // value already counted
 if(now<s.boostUntil)m*=2;
 return m;
}
export function specializationMult(s:IdleState,id:string){
 if(s.specialization==="ecommerce"&&["guias","tiendas"].includes(id))return 3;
 if(s.specialization==="agentes"&&["agentes","tpv"].includes(id))return 3;
 if(s.specialization==="marca"&&["web","seo","laser"].includes(id))return 3;
 return 1;
}
export function cycleIncome(s:IdleState,id:string,now=Date.now()){const g=gen(id),u=s.units[id]||0;return g.baseIncome*u*milestoneMult(u)*synergyMult(s,id)*specializationMult(s,id)*globalMult(s,now)*(s.generatorMult?.[id]??1);}
export function incomePerSecond(s:IdleState,now=Date.now(),onlyManaged=false){return GENERATORS.reduce((sum,g)=>{if(onlyManaged&&!s.managers.includes(g.id))return sum;return sum+cycleIncome(s,g.id,now)/g.cycle;},0);}
export function clickValue(s:IdleState,now=Date.now()){let base=1;if(s.upgrades.includes("plantillas"))base*=3;return Math.max(base,incomePerSecond(s,now)*0.02);}
function earn(s:IdleState,amount:number){if(amount>0&&Number.isFinite(amount)){s.cash+=amount;s.lifetime+=amount;s.runLifetime+=amount;}}
export function refreshAchievements(s:IdleState){for(const a of ACHIEVEMENTS)if(!s.achievements.includes(a.id)&&metric(s,a.metric)>=a.target)s.achievements.push(a.id);}
export function tick(input:IdleState,dt:number,now=Date.now()):IdleState{
 const s=structuredClone(input); if(dt<=0)return s;
 for(const g of GENERATORS){const u=s.units[g.id]||0;if(!u)continue;let p=(s.progress[g.id]||0)+dt/g.cycle;
  if(s.managers.includes(g.id)){const cycles=Math.floor(p);if(cycles>0)earn(s,cycles*cycleIncome(s,g.id,now));p-=cycles;}
  else p=Math.min(p,1);
  s.progress[g.id]=p;}
 s.lastSeen=now;refreshAchievements(s);return s;
}
export function collect(input:IdleState,id:string):{state:IdleState;amount:number}{
 const s=structuredClone(input);if((s.progress[id]||0)<1||!(s.units[id]>0))return{state:s,amount:0};
 const amount=cycleIncome(s,id)*1.1;earn(s,amount);s.progress[id]=0;refreshAchievements(s);return{state:s,amount};
}
export function clickHq(input:IdleState){const s=structuredClone(input);const amount=clickValue(s);earn(s,amount);s.clicks++;refreshAchievements(s);return{state:s,amount};}
export function buy(input:IdleState,id:string,k:number){const s=structuredClone(input);const cost=bulkCost(s,id,k);if(k<=0||s.cash<cost)return{state:s,ok:false,cost};s.cash-=cost;s.units[id]=(s.units[id]||0)+k;refreshAchievements(s);return{state:s,ok:true,cost};}
export function hireManager(input:IdleState,id:string){const s=structuredClone(input),g=gen(id);if(s.managers.includes(id)||s.cash<g.managerCost||!(s.units[id]>0))return{state:s,ok:false};s.cash-=g.managerCost;s.managers.push(id);refreshAchievements(s);return{state:s,ok:true};}
export function buyUpgrade(input:IdleState,id:string){const s=structuredClone(input),u=UPGRADES.find(x=>x.id===id)!;if(s.upgrades.includes(id)||s.cash<u.cost||(u.requiresLifetime&&s.lifetime<u.requiresLifetime))return{state:s,ok:false};s.cash-=u.cost;s.upgrades.push(id);return{state:s,ok:true};}
export function offlineCapHours(s:IdleState){let h=2;for(const u of UPGRADES)if(u.kind==="offline"&&s.upgrades.includes(u.id))h+=u.value;if(s.upgrades.includes("directora"))h+=14;return Math.min(24,h);}
export function offlineEarnings(s:IdleState,now=Date.now()){const elapsed=Math.max(0,(now-s.lastSeen)/1000);const capped=Math.min(elapsed,offlineCapHours(s)*3600);return{seconds:capped,amount:incomePerSecond(s,now,true)*capped};}
export function claimOffline(input:IdleState,now=Date.now()){const s=structuredClone(input);const r=offlineEarnings(s,now);earn(s,r.amount);s.lastSeen=now;refreshAchievements(s);return{state:s,...r};}
export function ashGain(s:IdleState){return Math.floor(150*Math.sqrt(s.runLifetime/1e9));}
export function prestige(input:IdleState,specialization:string|null=null){const gain=ashGain(input);if(gain<1)return{state:input,ok:false,gain};const s=freshState();s.ash=input.ash+gain;s.prestiges=input.prestiges+1;s.lifetime=input.lifetime;s.achievements=[...input.achievements];s.missionsClaimed=input.missionsClaimed.filter(id=>id==="m8");s.specialization=specialization;s.onboardingStep=99;return{state:s,ok:true,gain};}
export function claimMission(input:IdleState,id:string){const s=structuredClone(input),m=MISSIONS.find(x=>x.id===id)!;if(s.missionsClaimed.includes(id)||metric(s,m.metric)<m.target)return{state:s,ok:false};s.missionsClaimed.push(id);earn(s,m.reward);return{state:s,ok:true};}
export function formatMoney(n:number){if(!Number.isFinite(n))return"∞ €";const abs=Math.abs(n);const fmt=(v:number,s:string)=>`${v.toLocaleString("es-ES",{maximumFractionDigits:v<10?1:0})} ${s}`;if(abs>=1e12)return fmt(n/1e12,"bill. €");if(abs>=1e9)return fmt(n/1e9,"mil M€");if(abs>=1e6)return fmt(n/1e6,"M€");if(abs>=1e3)return fmt(n/1e3,"mil €");return `${Math.floor(n).toLocaleString("es-ES")} €`;}
export function checksum(text:string){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16);}
export function serialize(s:IdleState){const payload=JSON.stringify(s);return JSON.stringify({version:1,savedAt:Date.now(),checksum:checksum(payload),payload});}
export function deserialize(raw:string|null):IdleState|null{try{if(!raw)return null;const e=JSON.parse(raw);if(e.version!==1||checksum(e.payload)!==e.checksum)return null;const s=JSON.parse(e.payload);return{...freshState(),...s,version:1};}catch{return null;}}
export function migrateLegacy(raw:string|null,now=Date.now()):IdleState|null{
 try{if(!raw)return null;const d=JSON.parse(raw);if(d.version!==3)return null;const s=freshState(now);
  const money=Math.max(0,Number(d.money)||0),earned=Math.max(0,Number(d.totalEarned)||0),employees=Math.max(0,Number(d.employees)||0);
  const businesses=d.ownedBusinesses&&typeof d.ownedBusinesses==="object"?Object.values(d.ownedBusinesses).reduce((a:number,b:any)=>a+Math.max(0,Number(b)||0),0):0;
  s.cash=money+5000+employees*1000+businesses*2500;s.lifetime=earned;s.runLifetime=earned;s.legacyBonus=s.cash-money;s.onboardingStep=99;s.lastSeen=now;return s;
 }catch{return null;}
}
