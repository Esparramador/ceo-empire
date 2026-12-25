// ─────────────────────────────────────────────────────────────────────────────
// Vehículos: coches modelados en Blender (blender/cars.py) con física arcade de
// bicicleta (giro según batalla y velocidad, freno de mano), luces, colisiones
// con la ciudad, choques que hacen daño, atropellos y la huida de El Topo.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { useGame, isUiBlocking } from "../lib/gameStore";
import { VEHICLE_CONFIGS, CHASE_ROUTE, type VehicleConfig } from "../lib/gameData";
import { vehicleModel } from "../lib/assets";
import { groundHeight, resolveCollision } from "../lib/city";
import { runtime, input, camera as camState, dist2D, lerpAngle, type VehicleRuntime } from "../lib/world";
import { sfx, engine } from "../lib/audio";
import { allNpcs, damageNpc } from "./npcLogic";
import { QUALITY, enhanceObject } from "./visuals";
import { spawnEffect } from "./Effects";

const MAX_STEER = 0.6;

/** Cartel de taxi o luces de patrulla sobre el techo. */
function RoofExtra({ kind, height }: { kind: "taxi" | "police"; height: number }) {
  const red = useRef<THREE.MeshStandardMaterial>(null!);
  const blue = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    if (kind !== "police" || !red.current || !blue.current) return;
    const on = useGame.getState().wantedLevel > 0;
    const flip = Math.sin(clock.elapsedTime * 12) > 0;
    red.current.emissiveIntensity = on ? (flip ? 4 : 0.2) : 0.6;
    blue.current.emissiveIntensity = on ? (flip ? 0.2 : 4) : 0.6;
  });
  if (kind === "taxi") {
    return (
      <mesh position={[0, height + 0.12, -0.3]}>
        <boxGeometry args={[0.8, 0.22, 0.32]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffd23f" emissiveIntensity={1.2} />
      </mesh>
    );
  }
  return (
    <group position={[0, height + 0.08, -0.2]}>
      <mesh position={[-0.28, 0, 0]}><boxGeometry args={[0.5, 0.14, 0.26]} /><meshStandardMaterial ref={red} color="#ff2020" emissive="#ff2020" emissiveIntensity={0.6} /></mesh>
      <mesh position={[0.28, 0, 0]}><boxGeometry args={[0.5, 0.14, 0.26]} /><meshStandardMaterial ref={blue} color="#2050ff" emissive="#2050ff" emissiveIntensity={0.6} /></mesh>
    </group>
  );
}

function Car({ cfg }: { cfg: VehicleConfig }) {
  const { scene } = useGLTF(vehicleModel(cfg.model));
  const group = useRef<THREE.Group>(null!);
  const headlight = useRef<THREE.SpotLight>(null!);

  const { obj, wheels, body, lights, extras, roofY } = useMemo(() => {
    const obj = enhanceObject(scene.clone(true));
    const lights: { head: THREE.MeshStandardMaterial[]; tail: THREE.MeshStandardMaterial[] } = { head: [], tail: [] };
    obj.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      // per-car copies of the light materials so brake lights are independent
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const cloned = mats.map(mat => {
        if (mat.name === "headlight" || mat.name === "taillight") {
          const c = (mat as THREE.MeshStandardMaterial).clone();
          (mat.name === "headlight" ? lights.head : lights.tail).push(c);
          return c;
        }
        return mat;
      });
      m.material = Array.isArray(m.material) ? cloned : cloned[0];
    });
    const wheels = ["FL", "FR", "RL", "RR"].map(k => obj.getObjectByName(`wheel_${k}`)).filter((w): w is THREE.Object3D => !!w);
    wheels.forEach(w => { w.rotation.order = "YXZ"; });
    const box = new THREE.Box3().setFromObject(obj);
    return {
      obj, wheels, lights,
      body: obj.getObjectByName("body") ?? obj,
      extras: (scene.userData ?? {}) as Record<string, number>,
      roofY: box.max.y,
    };
  }, [scene]);

  useEffect(() => {
    if (headlight.current) {
      headlight.current.target.position.set(0, 0, 25);
      headlight.current.add(headlight.current.target);
    }
  }, []);

  useFrame(() => {
    const g = group.current;
    const s = runtime.vehicles[cfg.id];
    if (!g || !s) return;
    // measurements from the GLB drive the physics (wheelbase, wheel size, footprint)
    if (extras.wheelbase) s.wheelbase = extras.wheelbase;
    if (extras.wheelRadius) s.wheelRadius = extras.wheelRadius;
    if (extras.length) s.length = extras.length;
    if (extras.width) s.width = extras.width;
    g.position.copy(s.pos);
    g.rotation.y = s.heading;
    for (const w of wheels) {
      w.rotation.x = s.wheelSpin;
      if (w.name.startsWith("wheel_F")) w.rotation.y = s.steer;
    }
    const k = 0.12;
    body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, THREE.MathUtils.clamp(-s.steer * s.speed * 0.006 - s.drift * 0.01, -0.09, 0.09), k);
    body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, s.braking ? 0.022 : -s.throttle * 0.014, k);
    body.position.y = Math.sin(runtime.clock * 22 + cfg.pos[0]) * 0.008 * Math.min(1, Math.abs(s.speed) / 18);

    const night = runtime.night;
    const active = runtime.player.inVehicleId === cfg.id || (cfg.ai && runtime.chase.active);
    for (const m of lights.head) m.emissiveIntensity = active ? 0.6 + night * 2.5 : 0.25;
    for (const m of lights.tail) m.emissiveIntensity = s.braking ? 4 : active ? 0.6 + night : 0.3;
    if (headlight.current) headlight.current.intensity = active && night > 0.2 ? 60 * night : 0;
  });

  return (
    <group ref={group} position={cfg.pos} rotation={[0, cfg.heading, 0]}>
      <primitive object={obj} />
      {cfg.roof && <RoofExtra kind={cfg.roof} height={roofY} />}
      <spotLight ref={headlight} position={[0, 0.8, 2.2]} angle={0.55} penumbra={0.6} distance={45} decay={1.4} color="#fff1d6" intensity={0} />
      {QUALITY.tier !== "low" && [-0.62, 0.62].map(x => (
        <mesh key={x} position={[x, 0.62, 7.4]} rotation={[Math.PI / 2 + 0.06, 0, 0]} visible={runtime.night > 0.25}>
          <coneGeometry args={[1.7, 10.5, 18, 1, true]} />
          <meshBasicMaterial color="#ffe9b8" transparent opacity={0.055 + runtime.wet * 0.05} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  );
}

/** Push the car's front, middle and rear out of the city; true when it hit something. */
function collideCar(s: VehicleRuntime): boolean {
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  const off = s.length / 2 - s.width / 2;
  let hit = false;
  for (const o of [off, 0, -off]) {
    const p = { x: s.pos.x + fx * o, z: s.pos.z + fz * o };
    if (resolveCollision(p, s.width / 2)) {
      s.pos.x = p.x - fx * o;
      s.pos.z = p.z - fz * o;
      hit = true;
    }
  }
  return hit;
}

export function VehicleSystem() {
  const lastCrash = useRef(0);
  const runOverAt = useRef<Record<string, number>>({});
  const skidAcc = useRef(0);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const store = useGame.getState();
    const k = input.keys;
    const playing = store.phase === "playing" && !isUiBlocking(store) && !runtime.idlePanelOpen;
    if (!playing) { engine.stop(); return; }

    for (const cfg of VEHICLE_CONFIGS) {
      const s = runtime.vehicles[cfg.id];
      if (!s) continue;
      const driving = runtime.player.inVehicleId === cfg.id;
      const fleeing = !!cfg.ai && runtime.chase.active && runtime.chase.vehicleId === cfg.id;

      if (fleeing) {
        // El Topo: sigue la ruta de huida en bucle, frena en las curvas
        const wp = CHASE_ROUTE[runtime.chase.waypoint % CHASE_ROUTE.length];
        const dx = wp[0] - s.pos.x, dz = wp[2] - s.pos.z;
        if (Math.hypot(dx, dz) < 7) runtime.chase.waypoint = (runtime.chase.waypoint + 1) % CHASE_ROUTE.length;
        const target = Math.atan2(dx, dz);
        const turning = Math.abs(Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading)));
        s.steer = THREE.MathUtils.clamp(Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading)), -MAX_STEER, MAX_STEER);
        s.heading = lerpAngle(s.heading, target, Math.min(1, delta * 2.2));
        const maxS = turning > 0.6 ? 9 : 17;
        s.speed += (maxS - s.speed) * Math.min(1, delta * 1.5);
        s.braking = turning > 0.6;
        s.pos.x += Math.sin(s.heading) * s.speed * delta;
        s.pos.z += Math.cos(s.heading) * s.speed * delta;
        collideCar(s);
        // ¿Le ha alcanzado el jugador? (pegado a él, o embistiéndolo con fuerza)
        const p = runtime.player;
        const dp = dist2D(s.pos, p.pos);
        if (dp < 6.5) {
          runtime.chase.contact += delta;
          const pv = p.inVehicleId ? runtime.vehicles[p.inVehicleId] : null;
          if (pv && Math.abs(pv.speed) > 8 && dp < 3.6) runtime.chase.contact += delta * 1.6;
          if (Math.random() < delta * 8) spawnEffect("sparks", s.pos.clone().setY(0.7), "#ffd9a0", 6, 0.8);
        } else {
          runtime.chase.contact = Math.max(0, runtime.chase.contact - delta * 0.45);
        }
        if (runtime.chase.contact >= 2.5) { runtime.chase.active = false; runtime.chase.caught = true; s.speed = 0; }
      } else {
        // --- input ---------------------------------------------------------------
        const on = driving && playing;
        const throttle = on ? (input.analog ? THREE.MathUtils.clamp(-input.moveY, -1, 1)
          : (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0)) : 0;
        const steerIn = on ? (input.analog ? THREE.MathUtils.clamp(-input.moveX, -1, 1)
          : (k.has("a") || k.has("arrowleft") ? 1 : 0) - (k.has("d") || k.has("arrowright") ? 1 : 0)) : 0;
        s.throttle = throttle;
        const handbrake = on && k.has(" ");

        // --- longitudinal --------------------------------------------------------
        s.braking = false;
        if (throttle > 0) {
          if (s.speed < -0.5) { s.speed += 30 * delta; s.braking = true; }
          else s.speed += cfg.accel * delta * (1 - Math.max(0, s.speed) / cfg.speed);
        } else if (throttle < 0) {
          if (s.speed > 0.5) { s.speed -= 30 * delta; s.braking = true; }
          else s.speed = Math.max(-cfg.speed * 0.3, s.speed - cfg.accel * 0.6 * delta);
        } else {
          // engine braking; an abandoned car stops quickly
          const decel = driving ? 2.5 + Math.abs(s.speed) * 0.08 : 9;
          s.speed -= Math.sign(s.speed) * Math.min(Math.abs(s.speed), decel * delta);
        }
        if (handbrake) {
          s.speed -= Math.sign(s.speed) * Math.min(Math.abs(s.speed), 22 * delta);
          s.braking = true;
        }

        // --- steering (bicycle model, less lock at speed) -------------------------
        const lock = MAX_STEER * (1 - Math.min(Math.abs(s.speed) / cfg.speed, 1) * 0.6);
        s.steer = THREE.MathUtils.lerp(s.steer, steerIn * lock, Math.min(1, delta * 6));
        s.heading += (s.speed * Math.tan(s.steer)) / s.wheelbase * (handbrake ? 1.6 : 1) * delta;

        // velocidad vectorial con agarre lateral: freno de mano = derrape real
        {
          const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
          const rx = fz, rz = -fx;
          let fwd = s.velX * fx + s.velZ * fz;
          let lat = s.velX * rx + s.velZ * rz;
          // la velocidad escalar manda en longitudinal; el lateral decae por grip
          fwd = s.speed;
          const grip = handbrake ? 1.6 : 9;
          lat *= Math.exp(-delta * grip);
          s.drift = lat;
          s.velX = fx * fwd + rx * lat;
          s.velZ = fz * fwd + rz * lat;
        }
        if (Math.hypot(s.velX, s.velZ) > 0.01) {
          const before = s.pos.clone();
          const steps = Math.max(1, Math.min(4, Math.ceil(Math.hypot(s.velX, s.velZ) * delta / 0.7)));
          let hit = false;
          for (let i = 0; i < steps; i++) {
            s.pos.x += (s.velX * delta) / steps;
            s.pos.z += (s.velZ * delta) / steps;
            if (collideCar(s)) { hit = true; break; }
          }
          if (hit) {
            const impact = Math.abs(s.speed);
            spawnEffect("sparks", s.pos.clone().setY(0.65), "#ffd9a0", impact > 10 ? 26 : 10, 1);
            if (driving && impact > 7 && runtime.clock - lastCrash.current > 0.5) {
              lastCrash.current = runtime.clock;
              sfx.crash();
              camState.shake = 0.4;
              store.takeDamage(Math.min(15, impact * 0.35), "crash");
              if (navigator.vibrate) navigator.vibrate(60);
            } else if (driving && impact > 2.5 && runtime.clock - lastCrash.current > 0.5) {
              lastCrash.current = runtime.clock;
              sfx.punch();
              camState.shake = Math.max(camState.shake, 0.14);
            }
            // rozadura desliza; frontal fuerte rebota poco
            s.speed *= impact > 16 ? -0.12 : 0.38;
            s.velX *= 0.35; s.velZ *= 0.35;
          }
          if (driving) runtime.player.distanceTravelled += dist2D(before, s.pos);

          // humo + sonido de derrape
          if (driving && Math.abs(s.drift) > 3.2 && Math.abs(s.speed) > 7) {
            skidAcc.current += delta;
            if (skidAcc.current > 0.05) {
              skidAcc.current = 0;
              const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
              spawnEffect("smoke", s.pos.clone().add(new THREE.Vector3(-fx * 1.7, 0.25, -fz * 1.7)), "#cccccc", 5, 0.7);
              if (Math.random() < 0.35) sfx.skid();
            }
          }

          // Atropellos: cápsula orientada + cooldown por NPC
          if (driving && Math.abs(s.speed) > 4) {
            const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
            const half = Math.max(0, s.length / 2 - s.width / 2);
            for (const n of allNpcs()) {
              if (n.state === "dead") continue;
              if (runtime.clock - (runOverAt.current[n.id] ?? -9) < 1.2) continue;
              const relX = n.pos.x - s.pos.x, relZ = n.pos.z - s.pos.z;
              const along = THREE.MathUtils.clamp(relX * fx + relZ * fz, -half, half);
              const cx = s.pos.x + fx * along, cz = s.pos.z + fz * along;
              if (Math.hypot(n.pos.x - cx, n.pos.z - cz) < s.width / 2 + 0.35) {
                runOverAt.current[n.id] = runtime.clock;
                damageNpc(n, Math.abs(s.speed) * 3.2, "vehicle", s.pos);
                spawnEffect("hit", n.pos.clone().setY(1), "#ff5040", 14, 1);
                sfx.punch();
                s.speed *= 0.82;
                camState.shake = Math.max(camState.shake, 0.2);
              }
            }
          }
        }
        if (driving) {
          engine.update(Math.abs(s.speed) / cfg.speed);
          store.setVehicleSpeed(Math.abs(s.speed) * 3.6);
        }
      }
      s.pos.y = THREE.MathUtils.lerp(s.pos.y, groundHeight(s.pos.x, s.pos.z), 1 - Math.exp(-delta * 14));
      s.wheelSpin += (s.speed * delta) / s.wheelRadius;
    }
  }, -3);

  return (
    <>
      {VEHICLE_CONFIGS.map(cfg => <Car key={cfg.id} cfg={cfg} />)}
    </>
  );
}

VEHICLE_CONFIGS.forEach(c => useGLTF.preload(vehicleModel(c.model)));
