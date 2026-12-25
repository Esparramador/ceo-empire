// Panel idle integrado sobre el juego completo: misma caja, mismos negocios,
// misiones que desbloquean, eventos del mundo (club/polícia/coches/jefes) y
// controles táctiles para móvil. Comprar desde el panel o en la puerta (B/U + tarjeta).
import { useEffect, useRef, useState } from "react";
import { ACHIEVEMENTS, EVENTS, GENERATORS, MISSIONS as IDLE_MISSIONS, UPGRADES } from "../engine/balance";
import { ashGain, bulkCost, formatMoney as fmtIdle, incomePerSecond, metric, offlineCapHours, totalUnits } from "../engine/economy";
import { BUSINESSES, MAIN_MISSIONS, SIDE_MISSIONS, MAX_BUSINESS_LEVEL, missionById, upgradeCost } from "../lib/gameData";
import { useGame, formatMoney } from "../lib/gameStore";
import { runtime, input, camera as camState } from "../lib/world";
import { talkTo } from "../game/interactions";
import { unlockAudio } from "../lib/audio";
import { useIdle, idleIncomePerSec, worldSnapshot } from "./idleStore";
import { businessOf, generatorMults, generatorOfBusiness, isSideMission, isUnlocked, unlockHint, unlocksFromMission, worldGlobalMult, worldOf } from "./integration";
import { LOGO } from "./logo";

type Tab = "negocios" | "mejoras" | "misiones" | "bolsa";
const distTo = (pos: [number, number, number]) => Math.round(Math.hypot(pos[0] - runtime.player.pos.x, pos[2] - runtime.player.pos.z));

function TouchControls() {
  const phase = useGame(s => s.phase);
  const nearby = useGame(s => s.nearby);
  const inVehicle = useGame(s => s.inVehicle);
  const [joy, setJoy] = useState<{ x: number; y: number } | null>(null);
  const joyRef = useRef<HTMLDivElement>(null);
  if (phase !== "playing") return null;
  const setKeys = (x: number, y: number) => {
    const dead = 0.12;
    const mag = Math.hypot(x, y);
    const scale = mag > dead ? (mag - dead) / (1 - dead) / (mag || 1) : 0;
    input.moveX = x * scale;
    input.moveY = y * scale;
    input.analog = mag > dead;
    if (mag > 0.92) input.keys.add("shift"); else input.keys.delete("shift");
  };
  const onJoy = (e: React.PointerEvent) => {
    const r = joyRef.current!.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)));
    const y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2)));
    setJoy({ x, y }); setKeys(x, y);
  };
  const endJoy = () => { setJoy(null); setKeys(0, 0); input.analog = false; input.keys.delete("shift"); };
  const press = (fn: () => void) => (e: React.PointerEvent) => { e.preventDefault(); unlockAudio(); fn(); };
  const g = () => useGame.getState();
  const camDrag = useRef<{ id: number; x: number; y: number } | null>(null);
  return (
    <div className="touch-controls" aria-label="Controles táctiles">
      <div className="camera-drag" aria-label="Arrastra para girar la cámara"
        onPointerDown={e => { unlockAudio(); camDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
        onPointerMove={e => {
          const d = camDrag.current;
          if (!d || d.id !== e.pointerId) return;
          camState.yaw -= (e.clientX - d.x) * 0.006;
          camState.pitch = Math.max(-0.1, Math.min(0.95, camState.pitch + (e.clientY - d.y) * 0.004));
          input.lastCameraInput = runtime.clock;
          camDrag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => { camDrag.current = null; }}
        onPointerCancel={() => { camDrag.current = null; }} />
      <div ref={joyRef} className="joystick" onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); onJoy(e); }}
        onPointerMove={e => joy && onJoy(e)} onPointerUp={endJoy} onPointerCancel={endJoy}>
        <div className="joystick-knob" style={{ transform: `translate(${(joy?.x ?? 0) * 30}px, ${(joy?.y ?? 0) * 30}px)` }} />
      </div>
      <div className="touch-buttons">
        <button onPointerDown={press(() => { camState.yaw += 0.45; input.lastCameraInput = runtime.clock; })} aria-label="Girar cámara izquierda">◀</button>
        <button onPointerDown={press(() => { camState.yaw -= 0.45; input.lastCameraInput = runtime.clock; })} aria-label="Girar cámara derecha">▶</button>
        {nearby.npcId && !inVehicle && <button onPointerDown={press(() => talkTo(nearby.npcId!))}>💬 F</button>}
        {nearby.vehicleId || inVehicle ? <button onPointerDown={press(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "e" })))}>🚗 E</button> : null}
        {nearby.businessId && !inVehicle && <button onPointerDown={press(() => g().buyBusiness(nearby.businessId!))}>🏢 B</button>}
        {nearby.businessId && !inVehicle && <button onPointerDown={press(() => g().upgradeBusiness(nearby.businessId!))}>⬆️ U</button>}
        <button onPointerDown={press(() => { input.attackHeld = true; input.attackPressed = true; })}
          onPointerUp={() => { input.attackHeld = false; }} onPointerCancel={() => { input.attackHeld = false; }} aria-label="Atacar">👊</button>
        <button onPointerDown={press(() => input.keys.add(" "))}
          onPointerUp={() => input.keys.delete(" ")} onPointerCancel={() => input.keys.delete(" ")}
          aria-label={inVehicle ? "Freno de mano" : "Saltar"}>{inVehicle ? "🛑" : "⬆"}</button>
      </div>
    </div>
  );
}

export default function IdleLayer() {
  const phase = useGame(s => s.phase);
  const money = useGame(s => s.money);
  const owned = useGame(s => s.ownedBusinesses);
  const completed = useGame(s => s.completedMissions);
  const employees = useGame(s => s.employees);
  const wanted = useGame(s => s.wantedLevel);
  const nearby = useGame(s => s.nearby);
  const inVehicle = useGame(s => s.inVehicle);
  const vehicleName = useGame(s => s.vehicleName);
  const idle = useIdle(s => s.idle);
  const offline = useIdle(s => s.offline);
  const [open, setOpen] = useState(false);
  useEffect(() => { runtime.idlePanelOpen = open; return () => { runtime.idlePanelOpen = false; }; }, [open]);
  const [tab, setTab] = useState<Tab>("negocios");
  const [amount, setAmount] = useState<1 | 10 | 100>(1);
  const [event, setEvent] = useState<typeof EVENTS[number] | null>(null);
  const [, setNow] = useState(0);
  const prevCompleted = useRef<string[] | null>(null);
  const prevBosses = useRef<string[] | null>(null);
  const taxiAcc = useRef(0);

  // Arranque: offline unificado + guardado periódico
  useEffect(() => {
    useIdle.getState().init();
    const save = setInterval(() => useIdle.getState().save(), 5000);
    const hide = () => { if (document.hidden) useIdle.getState().save(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", hide);
    return () => { clearInterval(save); document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", hide); };
  }, []);

  // Tick idle solo en partida; taxi en marcha cobra carreras
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now(); const dt = Math.min(1, (now - last) / 1000); last = now;
      if (useGame.getState().phase !== "playing") return;
      useIdle.getState().tickIdle(dt);
      const g = useGame.getState();
      if (g.inVehicle && g.vehicleName === "Taxi Crafter") {
        taxiAcc.current += dt;
        if (taxiAcc.current >= 5) { taxiAcc.current = 0; g.addMoney(120, true); g.notify("🚕 Carrera completada: +$120", "money"); }
      }
      setNow(now);
    }, 250);
    return () => clearInterval(id);
  }, []);

  // Eventos del mundo: historia desbloquea, secundarias/jefes dan boost
  useEffect(() => {
    const prev = prevCompleted.current;
    if (prev) {
      for (const id of completed.filter(c => !prev.includes(c))) {
        const m = missionById(id);
        for (const u of unlocksFromMission(id)) {
          const name = u === "prestige" ? "📈 Salida a Bolsa" : GENERATORS.find(g => g.id === u)?.name;
          useGame.getState().notify(`🔓 Desbloqueado en tu imperio IA: ${name}`, "success");
        }
        if (isSideMission(id)) { useIdle.getState().boost(10); useGame.getState().notify(`⚡ «${m?.title}»: boost x2 de ingresos IA durante 10 min`, "success"); }
      }
    }
    prevCompleted.current = completed;
  }, [completed]);
  const defeatedBosses = useGame(s => s.defeatedBosses);
  useEffect(() => {
    const prev = prevBosses.current;
    if (prev && defeatedBosses.length > prev.length) {
      useIdle.getState().boost(10);
      useGame.getState().notify("👑 Jefe derrotado: la ciudad compra sin miedo. Boost x2 IA 10 min", "success");
    }
    prevBosses.current = defeatedBosses;
  }, [defeatedBosses]);

  // Evento de elección cada ~4 min de partida
  useEffect(() => {
    if (phase !== "playing" || event) return;
    const id = setTimeout(() => setEvent(EVENTS[Math.floor(Math.random() * EVENTS.length)]), 240000);
    return () => clearTimeout(id);
  }, [phase, event]);

  if (phase === "menu" || phase === "intro") return null;
  const w = worldSnapshot();
  const synced = { ...idle, cash: money, worldMult: worldGlobalMult(w), generatorMult: generatorMults(w) };
  const ipsIdle = incomePerSecond(synced);
  const ipsWorld = useGame.getState().incomePerSec();
  const gain = ashGain(idle);
  const nearBiz = nearby.businessId ? BUSINESSES.find(b => b.id === nearby.businessId) : null;
  const nearMap = nearby.businessId ? generatorOfBusiness(nearby.businessId) : undefined;
  const nearGen = nearMap ? GENERATORS.find(g => g.id === nearMap.generatorId) : undefined;
  const st = useIdle.getState();

  const resolveEvent = (boost: boolean) => {
    if (boost) st.boost(10);
    else { const g = Math.max(500, Math.round((ipsIdle + ipsWorld) * 900)); useGame.getState().addMoney(g, true); useGame.getState().notify(`🎉 Evento: +${formatMoney(g)}`, "money"); }
    setEvent(null);
  };

  return (
    <>
      <TouchControls />
      {/* Chip HUD idle */}
      <button className="idle-chip" onClick={() => setOpen(o => !o)} aria-label="Abrir panel de imperio IA">
        <img src={LOGO} alt="" /><span><b>@shopycrafter · Imperio IA</b>
        <small>{formatMoney(money)} · +{fmtIdle(ipsWorld + ipsIdle)}/s (mundo {fmtIdle(ipsWorld)} + IA {fmtIdle(ipsIdle)}) · {idle.ash} ASH{idle.boostUntil > Date.now() ? " · ⚡x2" : ""}{wanted >= 3 ? " · 🚔 -20%" : ""}</small></span>
        <span aria-hidden>{open ? "▾" : "▴"}</span>
      </button>

      {/* Tarjeta en la puerta del negocio: comprar/mejorar sin abrir panel */}
      {nearBiz && !inVehicle && phase === "playing" && (
        <div className="door-card" role="group" aria-label={nearBiz.name}>
          <b>{nearBiz.icon} {nearBiz.name}{owned[nearBiz.id] ? ` · Nv${owned[nearBiz.id]}` : ""}</b>
          {nearGen && <span>{nearGen.icon} {nearGen.name}: {idle.units[nearGen.id] ?? 0} uds{idle.managers.includes(nearGen.id) ? ` · 🤖 ${nearGen.manager}` : ""}</span>}
          <div>
            {!owned[nearBiz.id] && <button onClick={() => useGame.getState().buyBusiness(nearBiz.id)}>Comprar edificio {formatMoney(useGame.getState().businessPrice(nearBiz.id))} (B)</button>}
            {owned[nearBiz.id] > 0 && owned[nearBiz.id] < MAX_BUSINESS_LEVEL && <button onClick={() => useGame.getState().upgradeBusiness(nearBiz.id)}>Mejorar {formatMoney(upgradeCost(nearBiz, owned[nearBiz.id]))} (U)</button>}
            {nearGen && isUnlocked(nearGen.id, w) && <button onClick={() => st.buyGen(nearGen.id, 1)}>+1 {nearGen.unit} · {fmtIdle(bulkCost(synced, nearGen.id, 1))}</button>}
            {nearGen && (idle.progress[nearGen.id] ?? 0) >= 1 && (idle.units[nearGen.id] ?? 0) > 0 && !idle.managers.includes(nearGen.id) &&
              <button onClick={() => st.collectGen(nearGen.id)}>💰 Cobrar +10%</button>}
          </div>
        </div>
      )}

      {open && (
        <section className="idle-panel" aria-label="Panel de imperio IA">
          <header>
            <div className="brand"><img src={LOGO} alt="Logo Shopy Crafter" /><div><strong>CEO EMPIRE · Imperio IA</strong><span>@shopycrafter — tu ciudad, tus negocios, tus agentes</span></div></div>
            <button className="close" onClick={() => setOpen(false)} aria-label="Cerrar panel">✕</button>
          </header>
          <div className="idle-stats">
            <div><b>{formatMoney(money)}</b><span>caja única</span></div>
            <div><b>+{fmtIdle(ipsWorld + ipsIdle)}/s</b><span>mundo + IA</span></div>
            <div><b>{Object.keys(owned).length}/9</b><span>negocios mapa</span></div>
            <div><b>{employees}/6 · {idle.managers.length}/8</b><span>empleados · managers IA</span></div>
            <div><b>{completed.filter(c => MAIN_MISSIONS.some(m => m.id === c)).length}/14 · {completed.filter(c => SIDE_MISSIONS.some(m => m.id === c)).length}/11</b><span>historia · secundarias</span></div>
            <div><b>{idle.ash} ASH</b><span>+{idle.ash * 2}% permanente</span></div>
          </div>
          {idle.onboardingStep < 99 && totalUnits(idle) === 0 && (
            <div className="onboarding"><span><b>Tu tienda vende. Tú duermes.</b> Compra Guías Gratis aquí o ve a la Cafetería Digital en el mapa. La historia desbloquea el resto de líneas.</span>
            <button onClick={() => st.click()}>👑 Trabajar HQ +{fmtIdle(1)}</button></div>
          )}
          <nav className="tabs" aria-label="Secciones imperio">
            {(["negocios", "mejoras", "misiones", "bolsa"] as Tab[]).map(t =>
              <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                {t === "negocios" ? "🏙️ Negocios" : t === "mejoras" ? "⚙️ Mejoras" : t === "misiones" ? "🎯 Misiones" : "📈 Bolsa"}
              </button>)}
          </nav>
          <div className="idle-scroll">
            {tab === "negocios" && <>
              <div className="buy-amount">{([1, 10, 100] as const).map(k =>
                <button key={k} className={amount === k ? "active" : ""} onClick={() => setAmount(k)}>x{k}</button>)}</div>
              <div className="generator-list">{GENERATORS.map(gen => {
                const map = worldOf(gen.id); const biz = businessOf(gen.id);
                const units = idle.units[gen.id] ?? 0; const lvl = owned[biz.id] ?? 0;
                const unlocked = isUnlocked(gen.id, w);
                const ready = (idle.progress[gen.id] ?? 0) >= 1 && units > 0 && !idle.managers.includes(gen.id);
                const managed = idle.managers.includes(gen.id);
                const cost = bulkCost(synced, gen.id, amount);
                return (
                  <article key={gen.id} className={`generator ${ready ? "ready" : ""} ${!unlocked ? "locked" : ""}`} style={{ "--accent": gen.color } as React.CSSProperties}>
                    <button className="gen-main" disabled={!unlocked} onClick={() => ready ? st.collectGen(gen.id) : st.buyGen(gen.id, amount)}
                      aria-label={`${gen.name}, ${units} unidades, en ${biz.name}`}>
                      <span className="gen-icon">{gen.icon}</span>
                      <span className="gen-info"><b>{gen.name} <em>{units}</em></b>
                        <small>{unlocked ? `${biz.icon} ${biz.name}${lvl ? ` Nv${lvl} (x${(synced.generatorMult?.[gen.id] ?? 1).toFixed(2)})` : " · sin edificio: x0.50"} · a ${distTo(biz.pos)} m` : `🔒 ${unlockHint(gen.id)}`}</small>
                        <span className="progress"><i style={{ width: `${Math.min(100, (idle.progress[gen.id] ?? 0) * 100)}%` }} /></span></span>
                      <span className="gen-cost">{ready ? "COBRAR" : unlocked ? `Comprar x${amount}` : "Bloqueado"}<b>{ready ? "+10% propina" : fmtIdle(cost)}</b></span>
                    </button>
                    <div className="manager-row">
                      <span>{managed ? `✅ ${gen.manager} trabajando en la puerta de ${biz.name}` : `🤖 ${gen.manager} automatiza y aparece en el mapa`}</span>
                      {!managed && <button disabled={!unlocked || units === 0 || money < gen.managerCost} onClick={() => st.hire(gen.id)}>Contratar {fmtIdle(gen.managerCost)}</button>}
                      {!lvl && unlocked && <button disabled={money < useGame.getState().businessPrice(biz.id)} onClick={() => useGame.getState().buyBusiness(biz.id)}>Comprar {biz.name} {formatMoney(useGame.getState().businessPrice(biz.id))}</button>}
                      {lvl > 0 && lvl < MAX_BUSINESS_LEVEL && <button disabled={money < upgradeCost(biz, lvl)} onClick={() => useGame.getState().upgradeBusiness(biz.id)}>Edificio Nv{lvl + 1} {formatMoney(upgradeCost(biz, lvl))}</button>}
                    </div>
                  </article>
                );
              })}</div>
              <p className="muted">Club Diamante (TPV) rinde x2 de noche · empleados de la calle +10% cada uno · búsqueda ≥3★: -20% IA · Taxi Crafter paga carreras.</p>
            </>}
            {tab === "mejoras" && <div className="card-list">
              {UPGRADES.map(u => { const has = idle.upgrades.includes(u.id); return (
                <article className="simple-card" key={u.id}><span>{u.icon}</span><div><b>{u.name}</b><p>{u.desc}</p></div>
                <button disabled={has || money < u.cost} onClick={() => st.upgrade(u.id)}>{has ? "Activa" : fmtIdle(u.cost)}</button></article>); })}
              <p className="muted">Offline unificado (negocios del mapa + managers): hasta {offlineCapHours(idle)} h.</p>
            </div>}
            {tab === "misiones" && <div className="card-list">
              <h2>Historia que desbloquea tu imperio</h2>
              {MAIN_MISSIONS.map(m => { const done = completed.includes(m.id); const unlocks = unlocksFromMission(m.id);
                return <article className="simple-card" key={m.id}><span>{done ? "✅" : "🎯"}</span><div><b>{m.title}</b>
                <p>{done ? "Completada" : m.objective}{unlocks.length ? ` · Desbloquea: ${unlocks.map(u => u === "prestige" ? "Salida a Bolsa" : GENERATORS.find(g => g.id === u)?.name).join(", ")}` : ""}</p></div></article>; })}
              <h2>Secundarias = boost x2 IA 10 min</h2>
              {SIDE_MISSIONS.map(m => <article className="simple-card" key={m.id}><span>{completed.includes(m.id) ? "✅" : "📋"}</span>
                <div><b>{m.title}</b><p>{completed.includes(m.id) ? "Completada" : m.objective}</p></div></article>)}
              <h2>Objetivos idle</h2>
              {IDLE_MISSIONS.map(m => { const done = metric(idle, m.metric) >= m.target; const claimed = idle.missionsClaimed.includes(m.id);
                return <article className="simple-card" key={m.id}><span>{claimed ? "✅" : done ? "🎁" : "🎯"}</span><div><b>{m.title}</b>
                <p>Premio {fmtIdle(m.reward)}</p></div>
                <button disabled={!done || claimed} onClick={() => st.claim(m.id)}>{claimed ? "Cobrada" : "Cobrar"}</button></article>; })}
              <h2>Logros · +1% global cada uno</h2>
              {ACHIEVEMENTS.map(a => <article className="simple-card" key={a.id}><span>{idle.achievements.includes(a.id) ? "🏆" : "🔒"}</span>
                <div><b>{a.title}</b><p>Objetivo {a.target.toLocaleString("es-ES")}</p></div></article>)}
            </div>}
            {tab === "bolsa" && <div className="bolsa">
              <h2>📈 Salida a Bolsa · Shopy Empire</h2>
              <p>Vende la capa IA y conserva Acciones Shopy (+2% permanente cada una). Tu ciudad, negocios, empleados y misiones se quedan contigo.</p>
              <div className="stats">
                <div><b>{fmtIdle(idle.runLifetime)}</b><span>ingresos run IA</span></div>
                <div><b>{gain} ASH</b><span>ganancia ahora</span></div>
                <div><b>{idle.prestiges}</b><span>salidas</span></div>
              </div>
              <p className="muted">{completed.includes("m14") ? "CEO del Año: la Bolsa es tu siguiente imperio." : gain > 0 ? "Puedes salir ya; terminar la historia (Acto V) lo hace oficial." : "Genera 1.000 M€ IA en esta run para tu primera salida útil."}</p>
              <div className="spec-grid">
                {([["ecommerce", "🛒 E-commerce", "Guías + Tiendas x3"], ["agentes", "🤖 Agentes", "Agentes + TPV x3"], ["marca", "🌐 Marca", "Web + Google + Láser x3"]] as const).map(([id, title, desc]) =>
                  <button key={id} disabled={gain < 1} onClick={() => { const r = st.doPrestige(id); if (r.ok) { useGame.getState().notify(`📈 Salida a bolsa: +${r.gain} ASH`, "success"); setTab("negocios"); } }}>
                    <b>{title}</b><span>{desc}</span></button>)}
              </div>
              <div className="save-actions">
                <button onClick={() => { if (confirm("¿Reiniciar solo la capa IA? Ciudad y misiones se conservan.")) st.resetIdle(); }}>Reiniciar capa IA</button>
              </div>
            </div>}
            <footer className="cta-footer">
              <div><b>¿Quieres esto en tu tienda real?</b><span>Catálogo, stock, SEO, imágenes, vídeos y agentes trabajando por ti.</span></div>
              <a href="https://shopycrafter.com/guias?utm_source=ceo-empire&utm_medium=game&utm_campaign=idle" target="_blank" rel="noreferrer">36 guías gratis</a>
              <a className="primary" href="https://shopycrafter.com/contacto?utm_source=ceo-empire&utm_medium=game&utm_campaign=idle" target="_blank" rel="noreferrer">Quiero mi agente / tienda IA</a>
            </footer>
          </div>
        </section>
      )}

      {offline && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Ganancias offline">
          <div className="modal"><span className="modal-icon">🌙</span><h2>Mientras no estabas…</h2>
            <p>Tus negocios del mapa y tus managers IA generaron <b>{formatMoney(Math.round(offline.amount))}</b> en {offline.seconds < 3600 ? `${Math.round(offline.seconds / 60)} min` : `${(offline.seconds / 3600).toFixed(1)} h`}.</p>
            <button className="primary-btn" onClick={() => st.claimOffline(1)}>Cobrar {formatMoney(Math.round(offline.amount))}</button>
            <button onClick={() => st.claimOffline(2)}>Cobrar x2 gratis en beta</button>
          </div>
        </div>
      )}
      {event && phase === "playing" && (
        <div className="event-card" role="dialog" aria-label={event.title}><span>{event.icon}</span>
          <div><b>{event.title}</b><p>{event.desc}</p>
            <div><button onClick={() => resolveEvent(false)}>{event.choiceA}</button>
            <button onClick={() => resolveEvent(true)}>{event.choiceB}</button></div></div>
          <button className="event-close" onClick={() => setEvent(null)} aria-label="Cerrar evento">×</button>
        </div>
      )}
    </>
  );
}
