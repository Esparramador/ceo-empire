// Balance data-driven: cambiar números aquí no exige tocar motor ni UI.
export interface GeneratorDef { id:string; name:string; icon:string; desc:string; unit:string; cycle:number; baseCost:number; baseIncome:number; manager:string; managerCost:number; color:string; }
export const GROWTH = 1.15;
export const GENERATORS: GeneratorDef[] = [
 {id:"guias",name:"Guías Gratis",icon:"📚",desc:"36 guías IA que captan leads",unit:"descarga",cycle:1,baseCost:15,baseIncome:1,manager:"Bot de Contenido",managerCost:300,color:"#f5c542"},
 {id:"tiendas",name:"Tiendas IA por API",icon:"🛒",desc:"Catálogo, SEO, stock, imágenes y anuncios",unit:"tienda conectada",cycle:3,baseCost:100,baseIncome:8,manager:"Agente Catálogo",managerCost:2000,color:"#2dd49f"},
 {id:"agentes",name:"Agentes IA",icon:"🤖",desc:"Atienden, reservan y venden 24/7",unit:"agente activo",cycle:6,baseCost:1100,baseIncome:47,manager:"Agente Reservas",managerCost:22000,color:"#7fb3ff"},
 {id:"web",name:"Diseño Web",icon:"🌐",desc:"Webs que convierten visitas en clientes",unit:"web publicada",cycle:12,baseCost:12000,baseIncome:260,manager:"Diseñadora IA",managerCost:240000,color:"#c084fc"},
 {id:"seo",name:"Google / SEO",icon:"📍",desc:"Ficha, reseñas y posicionamiento local",unit:"negocio posicionado",cycle:24,baseCost:130000,baseIncome:1400,manager:"Agente Reputación",managerCost:2600000,color:"#fb923c"},
 {id:"tpv",name:"TPV Hostelería",icon:"🧾",desc:"Comandas, carta QR y sala bajo control",unit:"local con TPV",cycle:60,baseCost:1400000,baseIncome:7800,manager:"Agente Sala",managerCost:28000000,color:"#f472b6"},
 {id:"laser",name:"Taller Láser xTool",icon:"✨",desc:"Tarjetas metal, placas QR y regalos",unit:"pedido láser",cycle:120,baseCost:20000000,baseIncome:44000,manager:"Robot Láser",managerCost:400000000,color:"#facc15"},
 {id:"apps",name:"Apps / CRM",icon:"📱",desc:"Extra que potencia todo el imperio",unit:"app con CRM",cycle:300,baseCost:330000000,baseIncome:260000,manager:"CTO IA",managerCost:6600000000,color:"#38bdf8"},
];
export interface UpgradeDef { id:string; name:string; icon:string; desc:string; cost:number; kind:"global"|"click"|"offline"|"cost"; value:number; requiresLifetime?:number; }
export const UPGRADES: UpgradeDef[] = [
 {id:"plantillas",name:"Plantillas que venden",icon:"⚡",desc:"Clic x3",cost:500,kind:"click",value:3},
 {id:"marca",name:"Marca conocida",icon:"👑",desc:"Todo x2",cost:10000,kind:"global",value:2,requiresLifetime:10000},
 {id:"recepcion",name:"Recepcionista IA",icon:"🌙",desc:"Offline +2 h",cost:50000,kind:"offline",value:2},
 {id:"contable",name:"Contable IA",icon:"🧮",desc:"Costes -10%",cost:250000,kind:"cost",value:0.9},
 {id:"oficina",name:"Oficina BCN",icon:"🏙️",desc:"Todo x2",cost:1000000,kind:"global",value:2,requiresLifetime:1000000},
 {id:"noche",name:"Turno nocturno IA",icon:"🦉",desc:"Offline +6 h",cost:5000000,kind:"offline",value:6},
 {id:"franquicia",name:"Franquicia España",icon:"🇪🇸",desc:"Todo x2",cost:100000000,kind:"global",value:2,requiresLifetime:100000000},
 {id:"directora",name:"Directora de Operaciones",icon:"🚀",desc:"Todo +50% y offline +14 h",cost:1000000000,kind:"global",value:1.5},
];
export interface MissionDef { id:string; title:string; metric:"lifetime"|"units"|"managers"|"clicks"|"prestiges"; target:number; reward:number; }
export const MISSIONS: MissionDef[] = [
 {id:"m1",title:"Primeros 100 €",metric:"lifetime",target:100,reward:50},
 {id:"m2",title:"10 unidades en marcha",metric:"units",target:10,reward:150},
 {id:"m3",title:"Primer manager IA",metric:"managers",target:1,reward:500},
 {id:"m4",title:"10.000 € generados",metric:"lifetime",target:10000,reward:2500},
 {id:"m5",title:"50 unidades",metric:"units",target:50,reward:10000},
 {id:"m6",title:"Equipo de 3 managers",metric:"managers",target:3,reward:100000},
 {id:"m7",title:"Primer millón",metric:"lifetime",target:1000000,reward:250000},
 {id:"m8",title:"Salida a bolsa",metric:"prestiges",target:1,reward:1000000},
];
export const ACHIEVEMENTS = [
 {id:"a-click",title:"CEO manos a la obra",metric:"clicks" as const,target:100},
 {id:"a-units",title:"Imperio en marcha",metric:"units" as const,target:100},
 {id:"a-managers",title:"Todo automatizado",metric:"managers" as const,target:8},
 {id:"a-rich",title:"Millonario digital",metric:"lifetime" as const,target:100000000},
];
export const EVENTS = [
 {id:"vip",icon:"🚐",title:"Cliente VIP",desc:"Quiere todo el pack hoy.",choiceA:"Cobrar 15 min",choiceB:"Boost x2 · 10 min"},
 {id:"viral",icon:"📸",title:"Viral en Instagram",desc:"Tu reel de tiendas IA explota.",choiceA:"Cobrar 15 min",choiceB:"Boost x2 · 10 min"},
 {id:"resena",icon:"⭐",title:"Reseña 5 estrellas",desc:"Google te pone primero.",choiceA:"Cobrar 15 min",choiceB:"Boost x2 · 10 min"},
 {id:"inversor",icon:"💼",title:"Inversor misterioso",desc:"Dinero rápido, sin letra pequeña.",choiceA:"Cobrar 15 min",choiceB:"Boost x2 · 10 min"},
];
export const MILESTONES=[25,50,100,200,300,400,500];
