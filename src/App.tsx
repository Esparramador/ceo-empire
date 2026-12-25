import { lazy, Suspense } from "react";
// Por defecto: el juego completo construido (ciudad, misiones, coches, combate)
// con la capa idle integrada encima. ?classic=1 = juego original sin idle.
// ?panel=1 = panel idle suelto (legado MVP).
const FullGame = lazy(() => import("./ClassicApp"));
const IdleApp = lazy(() => import("./idle/IdleApp"));
export default function App() {
  const q = new URLSearchParams(window.location.search);
  if (q.has("panel")) return <Suspense fallback={<div className="loading-screen">Cargando panel…</div>}><IdleApp /></Suspense>;
  return (
    <Suspense fallback={<div className="loading-screen">Cargando CEO Empire…</div>}>
      <FullGame idle={!q.has("classic")} />
    </Suspense>
  );
}
