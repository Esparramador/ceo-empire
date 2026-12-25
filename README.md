# CEO Empire — Idle Shopy Crafter 👑🛒

> El juego completo construido (ciudad Blender, historia, coches, combate) con la capa **idle tycoon** integrada encima: cada negocio del mapa es una línea Shopy Crafter que vende sola. **Tu tienda vende. Tú duermes.**

## Jugar

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 184 tests
npm run build      # producción en dist/public
npm run preview
```

- **Por defecto (`/`): juego completo + idle integrado.** Ciudad de 25 manzanas, 14 misiones en 5 actos, 11 secundarias, 9 negocios, empleados, 8 coches, combate, policía, Club Diamante, NPCs, HUD/minimapa, día/noche, sonido y guardado — todo lo construido, sin sustituir.
- **Caja única:** el dinero es el mismo para mundo e idle. Ingreso total = negocios del mapa + generadores IA (visible en HUD y chip Imperio IA).
- **8 generadores en edificios reales:** Guías→Cafetería Digital, Tiendas IA→E-commerce Hub, Agentes→Torre de IA, Web→Estudio de Diseño, Google/SEO→Agencia Marketing, TPV→Club Diamante (x2 de noche), Láser→Escuela de Código, Apps/CRM→Fábrica de Apps. El 9º, Shopy Empire, es la **Salida a Bolsa** (ASH + especialización; resetea solo la capa IA).
- **Desbloqueo por historia o por compra:** cada línea se abre completando su misión principal o comprando su edificio en el mapa. Nivel de edificio multiplica su generador (Nv3 x2.56); sin edificio opera a x0.50 desde el HQ.
- **Comprar donde quieras:** panel Imperio IA (chip inferior), tarjeta en la puerta del negocio, teclas B/U, panel Imperio (Tab) con compra directa. Managers IA visibles como robots en la puerta; empleados contratados en la calle +10% también a la IA.
- **Mundo que afecta al idle:** secundarias y jefes derrotados = boost x2 10 min, búsqueda ≥3★ = -20% IA, Taxi Crafter paga carreras, club x2 de noche. Offline unificado: negocios del mapa + managers, con cap ampliable.
- **Móvil:** joystick analógico (velocidad parcial + sprint al fondo), arrastre con dedo derecho para cámara yaw/pitch, botones F/E/B/U/ataque/salto-freno y panel a pantalla completa.
- **Guardado:** partida del mundo `ceo-empire-save-v3` intacta + capa IA versionada con checksum y doble slot; la copia legacy nunca se borra.
- **`/?classic=1`:** juego original sin capa idle. **`/?panel=1`:** panel idle suelto del MVP anterior.
- **CTA Shopy Crafter:** guías gratis y contacto con UTM en el panel. Agentes siempre a contacto personalizado.

Arquitectura: motor puro en `src/engine/`, mapeo mundo↔idle en `src/idle/integration.ts`, estado compartido en `src/idle/idleStore.ts`, balizas/managers 3D en `src/game/IdleWorld.tsx`, panel en `src/idle/IdleLayer.tsx`.

## ✨ Pasada visual y dinámica

Sobre los GLB construidos, sin regenerar Blender (no disponible en el entorno de build; los generadores `blender/*.py` quedaron actualizados para la próxima regeneración):

- **PBR runtime** (`src/game/visuals.ts`): clasificación por nombre de material — pintura de coche con clearcoat, cristal físico, escaparates, piel con sheen, tela/cuero/metal/follaje con microdetalle procedural (bump), asfalto y aceras que se vuelven reflectantes al mojarse.
- **Ciudad viva**: tráfico ambiente con los coches Blender (frenan y pitan), equipos de tejado/antenas con baliza instanciados, charcos, alcantarillas, agua de fuente, anillo dorado del HQ, láseres del Club Diamante, motas/luciérnagas y chubascos periódicos con suelo mojado. Forzar con `?weather=rain|clear`.
- **Calidad adaptativa**: perfil low/medium/high por dispositivo (`?quality=low|medium|high`), DPR dinámico según FPS, sombras suaves, niebla/exposición por hora y lluvia, respeto a `prefers-reduced-motion`.
- **Dinámica**: aceleración analógica, coyote/buffer de salto, pasos/aterrizaje, cámara al hombro con FOV de sprint; conducción con derrape real (grip lateral), substeps antitu­nel, choques que deslizan, humo de derrape, suspensión; NPC con LOS, separación, knockback con colisión, stagger y telegraph de ataque; colisión con props grandes y coches aparcados.
- **Feedback**: partículas (impacto, polvo, humo, cobro idle, checkpoints), trazadoras y destello de disparo, sonidos de bocina/pasos/derrape/cobro/manager, compresor de audio y motor con subgrave. Pausa global real: diálogo/panel idle/pausa congelan IA, vehículos y misiones (la economía idle sigue).

---

## 📖 Historia

- **Acto I — El garaje**: *El Inicio del Imperio* (el maletín con los datos de los primeros mil crafters, en el Shopy HQ), *Expansión de Mercado* (la Cafetería Digital, primer showroom) y una entrega contrarreloj en coche.
- **Acto II — Competencia sucia**: Lord Tuétano vende copias baratas con un ejército de esqueletos. Limpia el noreste y, en *El Rival Amenaza*, derríbalo ante su guarida.
- **Acto III — Crecimiento**: *Imperio Imparable* (cuatro negocios), los chips de datos filtrados, la contratación de talento y la compra del Club Diamante.
- **Acto IV — Guerra de mercado**: Corporación Titán manda a sus mercenarios (Guerrero Carmesí y Guerrero Sombrío), llegas a seis negocios y persigues en coche a Víctor Salas, el CFO que vendía los datos.
- **Acto V — La salida a bolsa**: la Torre de Hielo de Titán, guardada por el Conde Glaciar y el Dragón de Hielo, y *CEO del Año*: la firma en el helipuerto.

Las cinco misiones originales del juego (en cursiva) forman la columna de la campaña. Secundarias: reparto express, dos carreras, taxi nocturno, rescate de la becaria, los matones del club, cazarrecompensas, **Los Socios de Tuétano** (Barón Bombón y Malvik el Especulador), el reto del bárbaro, campaña de carteles e inversión ángel.

## 🎮 Jugabilidad

- **Ciudad de Blender**: calles con marcas viales y pasos de cebra, aceras elevadas, rascacielos con ventanas que se encienden de noche, parques, fuente, farolas con luz real cerca del jugador, semáforos y mobiliario. Los edificios son sólidos.
- **Lugares de la historia** en sus propios solares: la plaza y la torre del Shopy HQ, la armería del Vendedor, el Club Diamante (terraza, escenario, DJ, barra, neones, ingresos x2 de noche), el helipuerto, la guarida de Tuétano y el ring de Don Rufo, la Fortaleza Carmesí, el desguace del Chatarrero, el Bastión Sombrío y la Torre de Hielo.
- **8 coches modelados en Blender** con física arcade (batalla, giro según velocidad, freno de mano, luces de freno y faros de noche): Rosso CEO, Toro Azul, Volt Verde, Dorado Royale, Bianco GT, el Taxi Crafter, la Patrulla y el sedán de Víctor (persecución con IA).
- **Combate**: puños, bate y pistola con munición; enemigos con vida, botín y reaparición; jefes con barra de vida.
- **Policía y estrellas de búsqueda** al atacar civiles; bajan con el tiempo si te alejas.
- **Negocios mejorables** (3 niveles), **empleados** (+10 % cada uno), tienda, objetos por la ciudad.
- **HUD** completo, minimapa con objetivo y distancia, panel de imperio, pausa, ayuda, muerte con reaparición en el hospital y pantalla de victoria.
- **Sonido sintetizado** con WebAudio (sin ficheros).
- **Guardado automático** en el navegador y botón «Continuar». Empezar de cero pide confirmación si hay partida guardada.

## 🕹️ Controles

| Tecla | Acción |
|-------|--------|
| `W A S D` / flechas | Moverse · en coche: acelerar, frenar y girar |
| Ratón (clic en el juego para capturar) | Girar la cámara · rueda = zoom |
| `Shift` | Correr |
| `Espacio` | Saltar · freno de mano en coche |
| Clic izquierdo | Atacar / disparar |
| `1` `2` `3` / `Q` | Cambiar de arma |
| `R` | Usar kit médico |
| `F` | Hablar con un NPC (misiones, tienda, contratar) |
| `E` | Entrar / salir del coche |
| `B` / `U` | Comprar / mejorar el negocio cercano |
| `I` · `Tab` · `H` · `M` | Inventario · panel de imperio · ayuda · silenciar |
| `Esc` | Pausa / cerrar ventanas |

## 🚀 Puesta en marcha

Node 20 o superior.

```bash
npm install
npm run dev        # http://localhost:5173 (PORT=xxxx para cambiarlo)
npm test           # pruebas (Vitest): historia, estado, ciudad y colisiones
npm run build      # comprobación de tipos + build de producción en dist/public
npm run preview    # sirve el build de producción
```

Variables opcionales: `PORT` y `BASE_PATH` (ruta base para desplegar en una subcarpeta). Con `?debug=1` en la URL, la consola tiene `window.__CEO` (estado, mundo en vivo e input) para pruebas.

## 🧩 Modelos 3D

### Cadena de Blender (`blender/`)

La ciudad, los coches, el mobiliario y los personajes sustitutos salen de scripts de Python para Blender y se exportan como GLB a `public/assets/generated/`. El trazado de la ciudad, que usan las colisiones, va a `src/lib/cityLayout.json`.

```bash
npm run build:assets                                     # todo (necesita bpy: pip install bpy==4.2.0)
blender -b -P blender/build_assets.py -- --only cars     # o con Blender instalado: cars|characters|props|city
python3 blender/preview.py public/assets/generated/vehicles/rosso_ceo.glb preview.png
```

En macOS, Blender necesita acceso a la GPU (Metal) incluso en modo `-b`. Para añadir un coche, añade un diseño a `CARS` en `blender/cars.py` (o una variante con `_variant`), regenera y añade la entrada en `VEHICLE_CONFIGS` (`src/lib/gameData.ts`).

### Personajes

Cada personaje busca, por este orden:
1. `public/assets/models/<nombre>.glb` (o `.stl`): modelos propios del autor. Los bustos reciben piernas animadas; la orientación, la altura y el modo de cada uno están en `MODEL_CONFIG` (`src/game/Characters.tsx`).
2. `public/assets/generated/characters/<nombre>.glb`: los muñecos de Blender (articulados: piernas y brazos se animan al andar, golpear y bailar).
3. El personaje generado por código, si no hay ninguno de los anteriores.

Los modelos del kit (`public/assets/kit/`) son de licencia libre (CC0 / MIT); orígenes y licencias en [`public/assets/kit/LICENSES.md`](public/assets/kit/LICENSES.md). No se usan personajes, nombres ni assets de otros juegos o franquicias.

## 📁 Estructura

```
src/
├── App.tsx                 # Menú / juego / capas de interfaz
├── lib/
│   ├── gameData.ts         # Historia, misiones, negocios, NPCs, coches, armas, tienda y lugares
│   ├── gameStore.ts        # Estado (Zustand) + guardado en localStorage
│   ├── world.ts            # Estado en tiempo real (posiciones, input, persecución)
│   ├── city.ts             # Trazado de la ciudad, altura del suelo, colisiones y línea de visión
│   ├── audio.ts · textures.ts · assets.ts
├── game/
│   ├── Game.tsx            # Canvas R3F + pantalla de carga
│   ├── World.tsx           # Ciudad de Blender + lugares de la historia + marcadores de negocio
│   ├── Characters.tsx      # Personajes: modelo propio → Blender → generado por código
│   ├── Player.tsx          # Movimiento, cámara, combate, recogida, ingresos, autoguardado
│   ├── NPCSystem.tsx       # IA de NPCs y policía, barras de vida
│   ├── VehicleSystem.tsx   # Coches de Blender, conducción y persecución
│   ├── MissionSystem.tsx   # Objetivos, cronómetro y baliza
│   ├── interactions.ts · npcLogic.ts · Pickups.tsx · KitModel.tsx · DayNight.tsx
└── ui/                     # Menú, HUD, minimapa, diálogo, inventario, imperio, intro y pantallas
blender/                    # Generadores de la ciudad, coches, mobiliario y personajes
```

## 📄 Licencia

MIT para el código. Los modelos de `public/assets/models/` son propiedad del autor del juego.


## Modelos 3D originales Shopy Crafter

Pack GLB propio en `public/assets/shopy3d/` (23 modelos glTF, sin assets externos), generado con `tools/build_shopy_models.py` (trimesh + numpy): HQ con logo SC, 8 edificios de negocio diferenciados, Club Diamante, coche CEO/taxi/patrulla, personaje CEO, NPC cliente, manager IA, farola, semáforo, banco, papelera, contenedor, árbol y fuente. Materiales PBR negro/dorado con emisivos; geometría estática fusionada por material para pocos draw calls; ruedas y extremidades como nodos animables. Regenerar: `pip install trimesh numpy && npm run build:shopy-models`. Inventario con tamaños/triángulos en `public/assets/shopy3d/inventory.json`.
