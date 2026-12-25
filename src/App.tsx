import { lazy, Suspense } from "react";
import IdleApp from "./idle/IdleApp";
const ClassicApp = lazy(() => import("./ClassicApp"));
export default function App(){
  const classic = new URLSearchParams(window.location.search).has("classic");
  return classic ? <Suspense fallback={<div className="loading-screen">Cargando modo clásico…</div>}><ClassicApp/></Suspense> : <IdleApp/>;
}
