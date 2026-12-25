import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor, useProgress } from "@react-three/drei";
import { Suspense, useCallback, useEffect, useState } from "react";
import * as THREE from "three";
import { DayNightSystem } from "./DayNight";
import { World } from "./World";
import { Player } from "./Player";
import { NPCSystem } from "./NPCSystem";
import { VehicleSystem } from "./VehicleSystem";
import { MissionSystem } from "./MissionSystem";
import { Pickups } from "./Pickups";
import { IdleWorld } from "./IdleWorld";
import { Effects } from "./Effects";
import { Atmosphere } from "./Atmosphere";
import { CityDetail } from "./CityDetail";
import { Traffic } from "./Traffic";
import { QUALITY } from "./visuals";

/**
 * The models load inside the Canvas, whose Suspense fallback can only be 3D,
 * so without this the player sees a black screen under the HUD for seconds.
 */
function LoadingOverlay({ ready }: { ready: boolean }) {
  const { progress } = useProgress();
  if (ready) return null;
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="loading-title">CEO EMPIRE</div>
      <div className="loading-bar"><div style={{ width: `${Math.round(progress)}%` }} /></div>
      <div className="loading-text">
        {/* models are preloaded from the menu; after 100% the GPU still has to build the scene */}
        {progress < 100 ? `Cargando la ciudad… ${Math.round(progress)}%` : "Preparando la ciudad…"}
      </div>
    </div>
  );
}

/** Mounts only once everything in its Suspense boundary has loaded. */
function SceneReady({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export function Game() {
  // The world state is reset by the store (newGame / continueGame / respawn).
  const [ready, setReady] = useState(false);
  const [dpr, setDpr] = useState(QUALITY.dpr[1]);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <>
      <div style={{ position: "fixed", inset: 0, width: "100%", height: "100%" }}>
        <Canvas
          shadows="soft"
          gl={{
            antialias: QUALITY.antialias,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            powerPreference: "high-performance",
            stencil: false,
          }}
          dpr={dpr}
          camera={{ fov: 65, near: 0.1, far: 600, position: [0, 5, 40] }}
          style={{ background: "#000" }}
          // owner models with a pedestal are clipped by a plane (MODEL_CONFIG.clipBottom)
          onCreated={({ gl }) => {
            gl.localClippingEnabled = true;
            if (new URLSearchParams(window.location.search).has("debug")) {
              (window as unknown as { __CEO_GL: unknown }).__CEO_GL = gl;
            }
          }}
        >
          <PerformanceMonitor
            onDecline={() => setDpr(d => Math.max(QUALITY.dpr[0], d - 0.25))}
            onIncline={() => setDpr(d => Math.min(QUALITY.dpr[1], d + 0.15))}
            flipflops={3}
            onFallback={() => setDpr(QUALITY.dpr[0])}
          />
          <Suspense fallback={null}>
            <DayNightSystem />
            <World />
            <CityDetail />
            <Traffic />
            <Pickups />
            <Player />
            <NPCSystem />
            <VehicleSystem />
            <MissionSystem />
            <IdleWorld />
            <Atmosphere />
            <Effects />
            <SceneReady onReady={onReady} />
          </Suspense>
        </Canvas>
      </div>
      {/* outside the fixed wrapper (its own stacking context) so it covers the HUD too */}
      <LoadingOverlay ready={ready} />
    </>
  );
}
