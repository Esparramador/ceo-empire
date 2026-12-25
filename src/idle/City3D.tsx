import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GENERATORS } from "../engine/balance";
import type { IdleState } from "../engine/economy";
import { CITY_MODEL } from "../lib/assets";

function ExistingCity(){
 const {scene}=useGLTF(CITY_MODEL);
 const fitted=useMemo(()=>{const clone=scene.clone(true);const box=new THREE.Box3().setFromObject(clone);const size=new THREE.Vector3();const center=new THREE.Vector3();box.getSize(size);box.getCenter(center);const scale=48/Math.max(size.x,size.z,1);clone.scale.setScalar(scale);clone.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale-3);clone.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.castShadow=false;m.receiveShadow=true;}});return clone;},[scene]);
 return <primitive object={fitted}/>;
}
function EmpireTowers({state}:{state:IdleState}){
 const group=useRef<THREE.Group>(null);
 useFrame(({clock})=>{if(group.current)group.current.rotation.y=Math.sin(clock.elapsedTime*0.08)*0.08;});
 return <group ref={group}>{GENERATORS.map((g,i)=>{const units=state.units[g.id]||0;const h=units?1.2+Math.min(7,Math.log10(units+1)*3.2):0.35;const x=-14+i*4;const ready=(state.progress[g.id]||0)>=1&&units>0;return <group key={g.id} position={[x,0,7]}>
  <mesh position={[0,h/2,0]} castShadow><boxGeometry args={[2.4,h,2.4]}/><meshStandardMaterial color={units?"#151a24":"#0b0e14"} emissive={g.color} emissiveIntensity={ready?0.55:units?0.12:0.02} roughness={0.35} metalness={0.55}/></mesh>
  <mesh position={[0,h+0.08,0]}><boxGeometry args={[2.55,0.16,2.55]}/><meshStandardMaterial color={g.color} emissive={g.color} emissiveIntensity={units?1.4:0.15}/></mesh>
  {units>0&&<Html position={[0,h+0.75,0]} center distanceFactor={18} occlude={false}><div className="city-label">{g.icon} {units}</div></Html>}
 </group>;})}
 <mesh position={[0,3.5,12.5]}><boxGeometry args={[2.6,7,2.6]}/><meshStandardMaterial color="#111827" emissive="#f5c542" emissiveIntensity={0.35} metalness={0.7} roughness={0.25}/></mesh>
 <Html position={[0,7.6,12.5]} center distanceFactor={18}><div className="city-label hq">👑 HQ SHOPY</div></Html>
 </group>;
}
function Traffic(){const ref=useRef<THREE.Group>(null);useFrame(({clock})=>{if(!ref.current)return;ref.current.children.forEach((c,i)=>{c.position.x=((clock.elapsedTime*(2+i*0.35)+i*9)%42)-21;});});
 return <group ref={ref}>{[0,1,2,3,4].map(i=><mesh key={i} position={[0,0.28,13.5-i*0.7]}><boxGeometry args={[1.5,0.45,0.7]}/><meshStandardMaterial color={["#f5c542","#2dd49f","#7fb3ff","#f472b6","#fff"][i]} emissive={["#f5c542","#2dd49f","#7fb3ff","#f472b6","#fff"][i]} emissiveIntensity={0.35}/></mesh>)}</group>;}
export default function City3D({state}:{state:IdleState}){
 return <Canvas dpr={[1,1.6]} camera={{position:[0,15,27],fov:44}} gl={{antialias:true,powerPreference:"high-performance"}} shadows>
  <color attach="background" args={["#070a12"]}/><fog attach="fog" args={["#070a12",38,85]}/>
  <ambientLight intensity={0.75}/><directionalLight position={[12,22,14]} intensity={2.2} color="#ffe3a3" castShadow/><pointLight position={[0,10,12]} intensity={45} color="#f5c542"/>
  <Suspense fallback={null}><ExistingCity/></Suspense>
  <mesh rotation={[-Math.PI/2,0,0]} position={[0,-0.03,7]} receiveShadow><planeGeometry args={[46,28]}/><meshStandardMaterial color="#0a0f18" roughness={0.9}/></mesh>
  <EmpireTowers state={state}/><Traffic/>
 </Canvas>;
}
useGLTF.preload(CITY_MODEL);
