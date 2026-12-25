import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ACHIEVEMENTS, EVENTS, GENERATORS, MISSIONS, UPGRADES } from "../engine/balance";
import { ashGain, bulkCost, buy, buyUpgrade, claimMission, clickHq, collect, deserialize, formatMoney, freshState, hireManager, incomePerSecond, metric, migrateLegacy, offlineCapHours, offlineEarnings, prestige, serialize, tick, totalUnits, type IdleState } from "../engine/economy";

const City3D=lazy(()=>import("./City3D"));
import { LOGO } from "./logo";
const SAVE="ceo-empire-idle-v1", BACKUP="ceo-empire-idle-v1-backup", LEGACY="ceo-empire-save-v3", LEGACY_BACKUP="ceo-empire-legacy-backup";
type Tab="negocios"|"mejoras"|"misiones"|"bolsa";
function loadInitial():{state:IdleState;offline:number;offlineSeconds:number;notice:string}{
 try{
  const legacyRaw=localStorage.getItem(LEGACY);
  if(legacyRaw&&!localStorage.getItem(LEGACY_BACKUP))localStorage.setItem(LEGACY_BACKUP,legacyRaw);
  const saved=deserialize(localStorage.getItem(SAVE))||deserialize(localStorage.getItem(BACKUP));
  if(saved){const off=offlineEarnings(saved);return{state:{...saved,lastSeen:Date.now()},offline:off.amount,offlineSeconds:off.seconds,notice:""};}
  const migrated=migrateLegacy(legacyRaw);
  if(migrated)return{state:migrated,offline:0,offlineSeconds:0,notice:`Partida anterior migrada con bonus de ${formatMoney(migrated.legacyBonus||0)}. Copia legacy conservada.`};
 }catch{}
 return{state:freshState(),offline:0,offlineSeconds:0,notice:""};
}
export default function IdleApp(){
 const initial=useMemo(loadInitial,[]);
 const [state,setState]=useState<IdleState>(initial.state);
 const [tab,setTab]=useState<Tab>("negocios");
 const [amount,setAmount]=useState<1|10|100>(1);
 const [offline,setOffline]=useState(initial.offline>1&&initial.offlineSeconds>60?initial.offline:0);
 const [notice,setNotice]=useState(initial.notice);
 const [event,setEvent]=useState<typeof EVENTS[number]|null>(null);
 const [floatText,setFloatText]=useState("");
 const stateRef=useRef(state);stateRef.current=state;
 const ips=incomePerSecond(state);
 useEffect(()=>{let last=performance.now();const id=setInterval(()=>{const now=performance.now();const dt=Math.min(1,(now-last)/1000);last=now;setState(s=>tick(s,dt));},100);return()=>clearInterval(id);},[]);
 useEffect(()=>{const save=()=>{try{const old=localStorage.getItem(SAVE);if(old)localStorage.setItem(BACKUP,old);localStorage.setItem(SAVE,serialize({...stateRef.current,lastSeen:Date.now()}));}catch{}};const id=setInterval(save,5000);const onHide=()=>{if(document.hidden)save();};document.addEventListener("visibilitychange",onHide);window.addEventListener("pagehide",save);return()=>{clearInterval(id);document.removeEventListener("visibilitychange",onHide);window.removeEventListener("pagehide",save);save();};},[]);
 useEffect(()=>{const id=setTimeout(()=>setEvent(EVENTS[Math.floor(Math.random()*EVENTS.length)]),90000);return()=>clearTimeout(id);},[event]);
 const toast=(t:string)=>{setFloatText(t);setTimeout(()=>setFloatText(""),1600);};
 const doClick=()=>{const r=clickHq(state);let s=r.state;if(s.onboardingStep===0&&s.clicks>=3){s={...s,cash:s.cash+15,onboardingStep:1};setNotice("Bonus CEO: +15 €. Compra tus primeras Guías Gratis.");}setState(s);toast(`+${formatMoney(r.amount)}`);};
 const doBuy=(id:string)=>{const r=buy(state,id,amount);if(r.ok){setState(r.state);toast(`+${amount} ${GENERATORS.find(g=>g.id===id)?.unit}`);}else toast("Te falta caja");};
 const doCollect=(id:string)=>{const r=collect(state,id);if(r.amount){setState(r.state);toast(`Cobrado ${formatMoney(r.amount)}`);}};
 const claimOff=(mult=1)=>{setState(s=>({...s,cash:s.cash+offline*mult,lifetime:s.lifetime+offline*mult,runLifetime:s.runLifetime+offline*mult,lastSeen:Date.now()}));setOffline(0);};
 const resolveEvent=(boost:boolean)=>{if(boost)setState(s=>({...s,boostUntil:Date.now()+10*60*1000}));else{const gain=Math.max(100,ips*900);setState(s=>({...s,cash:s.cash+gain,lifetime:s.lifetime+gain,runLifetime:s.runLifetime+gain}));toast(`Evento +${formatMoney(gain)}`);}setEvent(null);};
 const exportSave=()=>{navigator.clipboard?.writeText(btoa(serialize(state)));toast("Partida copiada");};
 const importSave=()=>{const text=prompt("Pega tu partida exportada");if(!text)return;try{const s=deserialize(atob(text));if(s){setState({...s,lastSeen:Date.now()});toast("Partida importada");}else toast("Partida no válida");}catch{toast("Partida no válida");}};
 const gain=ashGain(state);
 return <main className="idle-app">
  <header className="idle-header">
   <div className="brand"><img src={LOGO} alt="Logo Shopy Crafter"/><div><strong>CEO EMPIRE</strong><span>@shopycrafter · El juego de hacer crecer tu tienda</span></div></div>
   <div className="cashbox" aria-live="polite"><strong>{formatMoney(state.cash)}</strong><span>{formatMoney(ips)}/s · {state.ash} ASH</span></div>
  </header>
  <section className="city-wrap" aria-label="Ciudad de tu imperio">
   <Suspense fallback={<div className="city-fallback">Construyendo tu ciudad…</div>}><City3D state={state}/></Suspense>
   <button className="hq-button" onClick={doClick} aria-label="Trabajar en el HQ y ganar dinero">👑<span>Trabajar HQ</span><small>toca y cobra</small></button>
   {floatText&&<div className="float-text">{floatText}</div>}
   {state.boostUntil>Date.now()&&<div className="boost-pill">⚡ Boost x2 activo</div>}
  </section>
  {notice&&<div className="notice" role="status">{notice}<button onClick={()=>setNotice("")} aria-label="Cerrar aviso">×</button></div>}
  {state.onboardingStep<99&&<div className="onboarding"><b>Tu tienda vende. Tú duermes.</b><span>{state.onboardingStep===0?"Toca Trabajar HQ 3 veces.":totalUnits(state)===0?"Compra Guías Gratis: tu primer generador.":state.managers.length===0?"Ahorra para Bot de Contenido y automatiza Guías.":"Contrata managers, mejora y sal a bolsa."}</span><button onClick={()=>setState(s=>({...s,onboardingStep:99}))}>Saltar</button></div>}
  <nav className="tabs" aria-label="Secciones del juego">{(["negocios","mejoras","misiones","bolsa"] as Tab[]).map(t=><button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>{t==="negocios"?"🏙️ Negocios":t==="mejoras"?"⚙️ Mejoras":t==="misiones"?"🎯 Misiones":"📈 Bolsa"}</button>)}</nav>
  <section className="panel-scroll">
   {tab==="negocios"&&<>
    <div className="buy-amount" aria-label="Cantidad de compra">{([1,10,100] as const).map(k=><button key={k} className={amount===k?"active":""} onClick={()=>setAmount(k)}>x{k}</button>)}</div>
    <div className="generator-list">{GENERATORS.map(g=>{const units=state.units[g.id]||0;const cost=bulkCost(state,g.id,amount);const ready=(state.progress[g.id]||0)>=1&&units>0;const managed=state.managers.includes(g.id);const locked=units===0&&state.cash<g.baseCost*0.35&&g.id!=="guias";
     return <article key={g.id} className={`generator ${ready?"ready":""} ${locked?"locked":""}`} style={{"--accent":g.color} as React.CSSProperties}>
      <button className="gen-main" onClick={()=>ready?doCollect(g.id):doBuy(g.id)} aria-label={`${g.name}, ${units} unidades`}>
       <span className="gen-icon">{g.icon}</span><span className="gen-info"><b>{g.name} <em>{units}</em></b><small>{g.desc}</small><span className="progress"><i style={{width:`${Math.min(100,(state.progress[g.id]||0)*100)}%`}}/></span></span>
       <span className="gen-cost">{ready?"COBRAR":`Comprar x${amount}`}<b>{ready?"+10% propina":formatMoney(cost)}</b></span>
      </button>
      <div className="manager-row"><span>{managed?`✅ ${g.manager} trabajando solo`:`🤖 ${g.manager} automatiza este negocio`}</span>{!managed&&<button disabled={units===0||state.cash<g.managerCost} onClick={()=>{const r=hireManager(state,g.id);if(r.ok){setState(r.state);toast(`${g.manager} contratado`);}}}>Contratar {formatMoney(g.managerCost)}</button>}</div>
     </article>;})}</div>
   </>}
   {tab==="mejoras"&&<div className="card-list">{UPGRADES.map(u=>{const owned=state.upgrades.includes(u.id);return <article className="simple-card" key={u.id}><span>{u.icon}</span><div><b>{u.name}</b><p>{u.desc}</p></div><button disabled={owned||state.cash<u.cost} onClick={()=>{const r=buyUpgrade(state,u.id);if(r.ok)setState(r.state);}}>{owned?"Activa":formatMoney(u.cost)}</button></article>;})}
    <p className="muted">Offline actual: hasta {offlineCapHours(state)} h con managers trabajando.</p></div>}
   {tab==="misiones"&&<div className="card-list"><h2>Misiones</h2>{MISSIONS.map(m=>{const done=metric(state,m.metric)>=m.target;const claimed=state.missionsClaimed.includes(m.id);return <article className="simple-card" key={m.id}><span>{claimed?"✅":done?"🎁":"🎯"}</span><div><b>{m.title}</b><p>{formatMoney(Math.min(metric(state,m.metric),m.target))} / {formatMoney(m.target)} · Premio {formatMoney(m.reward)}</p></div><button disabled={!done||claimed} onClick={()=>{const r=claimMission(state,m.id);if(r.ok)setState(r.state);}}>{claimed?"Cobrada":"Cobrar"}</button></article>;})}
    <h2>Logros · +1% global cada uno</h2>{ACHIEVEMENTS.map(a=><article className="simple-card" key={a.id}><span>{state.achievements.includes(a.id)?"🏆":"🔒"}</span><div><b>{a.title}</b><p>Objetivo {a.target.toLocaleString("es-ES")}</p></div></article>)}</div>}
   {tab==="bolsa"&&<div className="bolsa">
    <h2>Salida a Bolsa</h2><p>Vende tu imperio, conserva Acciones Shopy y logros. Cada ASH da +2% permanente.</p>
    <div className="stats"><div><b>{formatMoney(state.runLifetime)}</b><span>ingresos run</span></div><div><b>{gain} ASH</b><span>ganancia ahora</span></div><div><b>{state.prestiges}</b><span>salidas</span></div></div>
    <p className="muted">{gain>=50?"Buen momento para salir a bolsa.":gain>0?"Puedes salir, pero crecer un poco más compensa.":"Llega a 1.000 M€ en esta run para tu primera salida útil."}</p>
    <div className="spec-grid">{[["ecommerce","🛒 E-commerce","Guías + Tiendas x3"],["agentes","🤖 Agentes","Agentes + TPV x3"],["marca","🌐 Marca","Web + Google + Láser x3"]].map(([id,title,desc])=><button key={id} disabled={gain<1} onClick={()=>{const r=prestige(state,id);if(r.ok){setState(r.state);setTab("negocios");toast(`+${r.gain} ASH`);}}}><b>{title}</b><span>{desc}</span></button>)}</div>
    <div className="save-actions"><button onClick={exportSave}>Exportar partida</button><button onClick={importSave}>Importar partida</button><button onClick={()=>{if(confirm("¿Borrar partida idle? La copia legacy se conserva.")){localStorage.removeItem(SAVE);localStorage.removeItem(BACKUP);setState(freshState());}}}>Reiniciar idle</button></div>
   </div>}
   <footer className="cta-footer">
    <div><b>¿Quieres esto en tu tienda real?</b><span>Catálogo, stock, SEO, imágenes, vídeos y agentes trabajando por ti.</span></div>
    <a href="https://shopycrafter.com/guias?utm_source=ceo-empire&utm_medium=game&utm_campaign=idle" target="_blank" rel="noreferrer">36 guías gratis</a>
    <a className="primary" href="https://shopycrafter.com/contacto?utm_source=ceo-empire&utm_medium=game&utm_campaign=idle" target="_blank" rel="noreferrer">Quiero mi agente / tienda IA</a>
   </footer>
  </section>
  {offline>0&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Ganancias offline"><div className="modal"><span className="modal-icon">🌙</span><h2>Mientras no estabas…</h2><p>Tus agentes vendieron <b>{formatMoney(offline)}</b>.</p><button className="primary-btn" onClick={()=>claimOff(1)}>Cobrar {formatMoney(offline)}</button><button onClick={()=>claimOff(2)}>Cobrar x2 gratis en beta</button></div></div>}
  {event&&<div className="event-card" role="dialog" aria-label={event.title}><span>{event.icon}</span><div><b>{event.title}</b><p>{event.desc}</p><div><button onClick={()=>resolveEvent(false)}>{event.choiceA}</button><button onClick={()=>resolveEvent(true)}>{event.choiceB}</button></div></div><button className="event-close" onClick={()=>setEvent(null)} aria-label="Cerrar evento">×</button></div>}
 </main>;
}
