// Lo visual del tránsito de city.js: un InstancedMesh por modelo, con el color de cada auto en
// `setColorAt`. City sólo llama add / set / remove / flush: para cambiar los modelos se toca `look`
// (qué geometría y material lleva cada auto) y nada más.
//
// Hoy: los modelos livianos de models.js (`modelFor` elige por tipo de vehicles.js: Gol, 208, Uno,
// Ka, Corolla, R12, 504, Hilux, el furgón y el colectivo O 405) y, para el taxi porteño, el Corolla negro con el
// techo amarillo; si los modelos no cargaron, los de vehicles.js. Los modelos llevan luces de freno
// (atributo por instancia `brake` de `brakeGeometry`). Las luces de giro son aparte: dos cajitas
// ámbar por auto (adelante y atrás, del lado que dobla) en un InstancedMesh propio, para no tocar
// el material de los modelos.
//
// Camiones (trucks.js, por models.js `modelFor` con los tipos semi, acoplado y truck): los semis y el
// camión con acoplado son dos instancias, el tractor y el remolque (`model.tractor`, `model.trailer`),
// cada una en el InstancedMesh de su pieza; City manda la pose del remolque en `set`. El color sale de
// `truckColor` (mucho blanco). Motos: los modelos de motos.js (agente "motos", `motoFor`) con
// el motociclista; mientras no cargan, una caja provisoria del tamaño de una 110 con el conductor.
import * as T from "three";
import { DEL_ARRANQUE, MODELS, TAMBOR, addDent, brakeGeometry, loadModels, loadedLod, modelFor, modelMaterial, pide, giroEnFreno, RUNNING } from "./models.js";
import { MOVILES } from "../policia/moviles.js";
import { sueltaCamion, truckColor, truckSteps } from "./trucks.js";
import { motoFor } from "./motos.js";
import { KINDS, shared, vehicleGeometry, vehicleMaterial } from "./vehicles.js";
import { matiz } from "./mugre.js";

// Los móviles de la policía que salen de un auto de calle: se cargan con los demás (main.js, loadModels). La lista del arranque ya está hecha
// cuando se llega acá: hay que sumarlos a mano, o no se cargan nunca y todo patrullero es el Corolla.
for (const m of Object.values(MOVILES))
  if (m.de && !MODELS[m.modelo]) {
    MODELS[m.modelo] = { ...MODELS[m.de], file: m.de, roof: m.techo };
    DEL_ARRANQUE.push(m.modelo);
  }
// El taxi de un solo color y el remís con señas (transito/taxis.js): el mismo del porteño sin el techo amarillo. Se bajan la primera vez que uno
// sale a la calle; hasta entonces va el Corolla liso, con su color.
MODELS.taxi_liso = { ...MODELS.taxi, roof: undefined, rotulos: { cartel: MODELS.taxi.rotulos.cartel, puertas: ["TAXI", "#141414", "#f2f2ee", ...MODELS.taxi.rotulos.puertas.slice(3)] } };
MODELS.remis = { ...MODELS.taxi_liso, rotulos: { cartel: ["REMIS", "#141414", "#f2f2ee"], puertas: ["REMIS", "#141414", "#f2f2ee", ...MODELS.taxi.rotulos.puertas.slice(3)] } };
const alquiler = (n) => loadedLod.get(n) || (typeof document !== "undefined" && loadModels({ lod: true, names: [n] }), loadedLod.get("corolla"));

// De cerca: a menos de CERCA metros (de la trompa o de la cola) un camión o una moto se dibuja con todos sus triángulos. La malla de siempre
// sigue haciendo la sombra y es la que leen choques.js y las balizas; a esa instancia se la esconde con brake.w.
const CERCA = 24,
  LUGARES = 6;
// Esa malla se prepara desde PREPARA metros, de a un paso por cuadro y de a un modelo (el más cercano): armada entera en el cuadro en que la moto
// pasaba al lado eran los tirones más largos de Córdoba (hasta 235 ms). La que no usó nadie en OLVIDA cuadros se suelta.
const PREPARA = 60,
  OLVIDA = 1800;
let procedural = null,
  plain = null;
// Medidas de los tipos que no están en vehicles.js (si no hay modelo).
const SIZE = { moto: { L: 1.95, W: 0.8 }, truck: { L: 8.8, W: 2.5 }, semi: { L: 17.4, W: 2.6 }, acoplado: { L: 20.1, W: 2.6 } };
// Pieza de un modelo de models.js / trucks.js: la trompa queda hacia -z (como el auto propio: así la
// rotación es la misma de main.js); los modelos y vehicles.js la traen hacia +z.
const piece = (model, size) => ({ key: "m:" + model.name, geometry: () => giraEje(brakeGeometry(model, size).rotateY(Math.PI)), material: () => modelMaterial(model), L: model.L, W: model.W, model, ...giraRuedas(model) });
// Entre ejes, para el ángulo de la rueda de adelante (0: ninguna dobla).
function giraRuedas({ full, geometry }) {
  const e = (full || geometry)?.attributes.eje;
  let a = -1e9, b = 1e9;
  if (e) for (let i = 0; i < e.count; i++) if (e.getW(i) > 3.5) continue; /* el tambor */ else if (e.getW(i) > 2.5) a = Math.max(a, e.getZ(i)); else if (e.getW(i) > 1.5) b = Math.min(b, e.getZ(i));
  return { batalla: a > b ? a - b : 0 };
}
function* fina(m) {
  if (m.moto) return yield* m.pasosCerca();
  if (!m.truck) return null;
  const [n, parte] = m.name.split(":"), t = yield* truckSteps(n, { lod: 0 });
  return !parte ? t.geometry : (t.tractor.name === m.name ? t.tractor : t.trailer).geometry;
}
// Media vuelta sin volver a medir la caja y la esfera vértice por vértice: la dan también ellas.
function mediaVuelta(g) {
  const { boundingBox: b, boundingSphere: e } = g;
  g.boundingBox = g.boundingSphere = null;
  g.rotateY(Math.PI);
  if (b) [b.min.x, b.max.x, b.min.z, b.max.z] = [-b.max.x, -b.min.x, -b.max.z, -b.min.z];
  if (e) (e.center.x *= -1), (e.center.z *= -1);
  g.boundingBox = b;
  g.boundingSphere = e;
  return g;
}
/** La geometría de cerca de un modelo, lista para su InstancedMesh, en pasos. Devuelve null si no tiene. */
function* pasosFina(m) {
  const geo = yield* fina(m);
  if (!geo) return null;
  yield;
  const g = brakeGeometry({ full: geo }, LUGARES);
  yield;
  return giraEje(mediaVuelta(g));
}
/** Geometría, material y medidas de un auto del tránsito (y del remolque, si articula). */
function look({ kind, taxi, cop, movil, modelo, seed, ruta }, size) {
  // Motos (motos.js, agente "motos"): Wave, Titan, FZ y scooter con su motociclista (casco de color),
  // algunas de reparto o con acompañante; mientras no cargan, la caja de abajo.
  const model = cop ? loadedLod.get(MOVILES[movil]?.modelo) || loadedLod.get("patrullero") : taxi ? (modelo ? alquiler(modelo) : loadedLod.get("taxi")) : kind === "moto" ? motoFor(seed) : loadedLod.get(modelo) || (pide(modelo), modelFor(ruta ? "micro" : kind, seed)); // ruta: el colectivo de la ruta es un micro de larga distancia; modelo: el auto de un rival (picadas.js)
  if (model?.tractor) return { ...piece(model.tractor, size), trailer: piece(model.trailer, size), art: model, L: model.L, W: model.W, color: truckColor(model.name, seed) };
  if (model) return { ...piece(model, size), color: model.truck ? truckColor(model.name, seed) : null };
  if (!KINDS[kind])
    // Moto (o un tipo nuevo sin modelo): caja provisoria con la base en el piso.
    return {
      key: "caja:" + kind,
      geometry: () => new T.BoxGeometry(SIZE[kind]?.W ?? 0.8, kind === "moto" ? 1.45 : 3, SIZE[kind]?.L ?? 2).translate(0, kind === "moto" ? 0.74 : 1.5, 0),
      material: () => (plain ||= new T.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 })),
      L: SIZE[kind]?.L ?? 2,
      W: SIZE[kind]?.W ?? 0.8,
    };
  return {
    key: kind + (taxi ? ":taxi" : ""),
    geometry: () => (taxi ? vehicleGeometry(kind, { taxi: true, lod: 1 }) : shared(kind, { lod: 1 }).clone()).rotateY(Math.PI),
    material: () => (procedural ||= vehicleMaterial()),
    L: KINDS[kind].L,
    W: KINDS[kind].W,
  };
}

// Dos motos negras no llevan al mismo tipo arriba: casco, ropa y mochila salen de este color (motos.js `suerte`), corrido menos de lo que se ve.
const apenas = (c) => c.setRGB(c.r * (0.97 + 0.06 * Math.random()) + 0.0015 * Math.random(), c.g * (0.97 + 0.06 * Math.random()), c.b * (0.97 + 0.06 * Math.random()));

// brakeGeometry gira la malla media vuelta, pero `eje` son datos: los centros de las ruedas se dan vuelta a mano.
function giraEje(g) {
  const e = g.attributes.eje;
  if (e) for (let i = 0; i < e.count; i++) if (e.getW(i) > 1.1) e.setXYZ(i, -e.getX(i), e.getY(i), -e.getZ(i));
  return g;
}
const hidden = new T.Matrix4().makeScale(0, 0, 0);
export class Fleet {
  constructor(root, { size = 40 } = {}) {
    this.root = root;
    this.size = size;
    this.groups = new Map();
    this.cuadro = 0;
    this.arma = null; // el grupo al que le toca un paso de `prepara` en este cuadro, y a qué distancia está
    this.turno = Infinity;
    this.m = new T.Matrix4();
    this.mt = new T.Matrix4();
    this.q = new T.Quaternion();
    this.qt = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, "YXZ");
    this.at = new T.Vector3();
    this.one = new T.Vector3(1, 1, 1);
    this.color = new T.Color();
    this.lm = new T.Matrix4();
    // Balizas de los patrulleros: dos por auto (azul y roja), más fuertes que 1 para el brillo de post.js.
    this.beacons = new T.InstancedMesh(new T.BoxGeometry(0.42, 0.1, 0.2), new T.MeshBasicMaterial({ color: 0xffffff }), 24);
    this.beacons.frustumCulled = false;
    this.beacons.name = "balizas";
    for (let i = 0; i < 24; i++) {
      this.beacons.setMatrixAt(i, hidden);
      this.beacons.setColorAt(i, this.color.setRGB(0, 0, 0));
    }
    this.beaconUsed = 0;
    root.add(this.beacons);
    // Guiñada de luces altas (city.js `susto`): dos ópticas por auto. Casi siempre no hay ninguna y no se dibuja.
    this.altas = new T.InstancedMesh(new T.BoxGeometry(0.26, 0.13, 0.05), new T.MeshBasicMaterial({ color: new T.Color(7, 6.8, 6) }), 12);
    this.altas.frustumCulled = this.altas.visible = false;
    this.altas.name = "luces altas";
    this.guinan = [];
    root.add(this.altas);
  }
  // Lugar libre en el InstancedMesh de la pieza l (lo arma la primera vez): { g, i } o i = -1.
  take(l, color) {
    let g = this.groups.get(l.key);
    if (!g) {
      const mesh = new T.InstancedMesh(l.geometry(), l.material(), this.size);
      mesh.count = 0;
      // Los autos se mueven: la esfera que abarca las instancias quedaría vieja.
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = "transito " + l.key;
      for (let i = 0; i < this.size; i++) mesh.setMatrixAt(i, hidden);
      this.root.add(mesh);
      g = { mesh, free: [], used: 0, dirty: true, brake: mesh.geometry.attributes.brake || null, lit: false, model: l.model, batalla: l.batalla || 0, L: l.L, cerca: null };
      this.groups.set(l.key, g);
    }
    const i = g.free.length ? g.free.pop() : g.used < this.size ? g.used++ : -1;
    if (i < 0) return { g: null, i };
    // El lugar puede venir de otro auto que se fue chocado.
    const dent = g.mesh.geometry.attributes.dent;
    if (dent && dent.getZ(i)) {
      dent.setXYZW(i, 0, 0, 0, 0);
      dent.needsUpdate = true;
    }
    g.mesh.setColorAt(i, l.model && !l.model.moto ? matiz(this.color.set(color), Math.random()) : l.model?.moto ? apenas(this.color.set(color)) : this.color.set(color));
    g.mesh.instanceColor.needsUpdate = true;
    g.mesh.count = Math.max(g.mesh.count, i + 1);
    return { g, i };
  }
  /** ¿Bajaron estos modelos de los que no vienen al arrancar? Si no, los pide. */
  listo(...n) {
    for (const q of n) if (!loadedLod.has(q)) alquiler(q);
    return n.every((q) => loadedLod.has(q));
  }
  // Un auto nuevo: devuelve su lugar (con su largo L y ancho W, que City usa para los choques; en los
  // articulados, `art`: el modelo de trucks.js con el enganche, para que City arrastre el remolque).
  add(car) {
    const l = look(car, this.size);
    const color = l.color ?? car.color;
    const { g, i } = this.take(l, color);
    if (i < 0) return { g: null, i: -1, L: l.L, W: l.W, art: l.art, color };
    const slot = { g, i, L: l.L, W: l.W, brake: false, color };
    if (l.trailer) {
      slot.art = l.art;
      slot.tail = { ...this.take(l.trailer, color), brake: false, L: l.trailer.L };
    }
    return slot;
  }
  // Pose: centro en el piso (x, y, z), rumbo h (adelante = (sin h, -cos h)), cabeceo (+ trompa
  // arriba) y rolido (+ lado derecho arriba), como el auto propio en main.js. blink: luz de giro
  // prendida en este cuadro (1 derecha, -1 izquierda, 0 apagada; el titileo lo da quien llama).
  // tr: pose del remolque { x, y, z, h, pitch } de los articulados (la de `slot.art.tractor` es x, z).
  set(slot, x, y, z, h, pitch, roll, brake = false, blink = 0, tr = null) {
    if (!slot?.g) return;
    brake = !!brake;
    // El giro y las balizas prenden la óptica del modelo (models.js): eran cubos en la esquina teórica del auto, y con la trompa redondeada
    // quedaban flotando en el aire.
    this.lit(slot, brake, blink);
    this.q.setFromEuler(this.e.set(pitch, -h, roll, "YXZ"));
    slot.g.mesh.setMatrixAt(slot.i, this.m.compose(this.at.set(x, y, z), this.q, this.one));
    slot.g.dirty = true;
    this.rueda(slot, x, y, z, h);
    const tail = slot.tail;
    if (tail?.g && tr) {
      this.lit(tail, brake, blink);
      this.qt.setFromEuler(this.e.set(tr.pitch || 0, -tr.h, 0, "YXZ"));
      tail.g.mesh.setMatrixAt(tail.i, this.mt.compose(this.at.set(tr.x, tr.y, tr.z), this.qt, this.one));
      tail.g.dirty = true;
      this.rueda(tail, tr.x, tr.y, tr.z, tr.h);
    }
  }
  // Lo que rodó la pieza y cuánto dobla su rueda de adelante (del radio de la curva que viene haciendo), y si le toca la malla de cerca.
  rueda(s, x, y, z, h) {
    const b = s.g.brake;
    if (!b || b.itemSize < 4) return;
    if (s.px !== undefined) {
      const d = Math.sin(h) * (x - s.px) - Math.cos(h) * (z - s.pz);
      if (Math.abs(d) < 4) {
        // A los 4 km vuelve a cero: con más metros el float ya no gira fino (se ve un salto de menos de una vuelta).
        s.rodado = ((s.rodado || 0) + d) % 4096;
        if (s.g.batalla && Math.abs(d) > 0.004) {
          let dh = h - s.ph;
          dh -= 2 * Math.PI * Math.round(dh / (2 * Math.PI));
          const max = s.g.model?.moto ? 0.2 : 0.5, v = Math.max(-max, Math.min(max, Math.atan((dh / d) * s.g.batalla)));
          s.dobla = (s.dobla || 0) + (v - (s.dobla || 0)) * Math.min(1, Math.abs(d) * 1.5);
        }
      }
    }
    s.px = x;
    s.pz = z;
    s.ph = h;
    const o = this.ojo, g = s.g;
    let lejos = 1e9;
    if (o && g.model && (g.model.moto || g.model.truck)) {
      const ex = o.x - x, ez = o.z - z, a = ex * Math.sin(h) - ez * Math.cos(h), l = ex * Math.cos(h) + ez * Math.sin(h);
      lejos = Math.hypot(Math.max(0, Math.abs(a) - g.L / 2), l, o.y - y);
    }
    if (lejos < PREPARA) {
      g.visto = this.cuadro;
      if (!g.cerca && lejos < this.turno) (this.turno = lejos), (this.arma = g);
    }
    const D = g.model?.moto ? CERCA * 0.65 : CERCA;
    s.fina = lejos < (s.fina ? D + 3 : D) && this.afina(s);
    b.setXYZW(s.i, b.getX(s.i), s.rodado || 0, -(s.dobla || 0), s.fina ? 2 : 1 + 0.4 * (s.pie || 0));
    g.lit = true;
  }
  // Un paso de la malla de cerca del modelo que está más cerca sin tenerla. Uno por cuadro, haya el tránsito que haya: no se junta ninguna fila.
  prepara() {
    const g = this.arma;
    this.arma = null;
    this.turno = Infinity;
    if (++this.cuadro % 60 === 0) this.olvida();
    if (!g || g.cerca || !g.model) return;
    const r = (g.obra ??= pasosFina(g.model)).next();
    if (!r.done) return;
    g.obra = null;
    if (!r.value) return void (g.model = null);
    const m = new T.InstancedMesh(r.value, g.mesh.material, LUGARES);
    m.setColorAt(0, this.color.setRGB(1, 1, 1));
    m.frustumCulled = m.castShadow = false;
    m.receiveShadow = true;
    m.name = g.mesh.name + " cerca";
    m.count = 0;
    this.root.add(m);
    g.cerca = { mesh: m, n: 0 };
  }
  // Suelta las que nadie tuvo a menos de PREPARA metros en un rato, también las que quedaron por la mitad.
  olvida() {
    for (const g of this.groups.values()) {
      if ((!g.cerca && !g.obra) || this.cuadro - g.visto < OLVIDA) continue;
      if (g.cerca) this.root.remove(g.cerca.mesh), g.cerca.mesh.geometry.dispose(), g.cerca.mesh.dispose();
      g.cerca = g.obra = null;
      g.model?.sueltaCerca?.();
      if (g.model?.truck) sueltaCamion(g.model.name.split(":")[0]);
    }
  }
  // Pone la pieza en la malla de cerca de su grupo. Falso si todavía no está o no entra: sigue la de siempre.
  afina(s) {
    const c = s.g.cerca;
    if (!c) return false;
    const k = c.n;
    // Recién agregada, prepare.js la esconde (capas en 0) hasta que compila: mientras tanto sigue la de siempre. Si no, el camión desaparecía.
    if (k >= LUGARES || !c.mesh.layers.mask) return false;
    c.n++;
    (c.de ||= [])[k] = s;
    return true;
  }
  // Copia a cada malla de cerca lo que tienen sus instancias en la de siempre (después de todos los `set`, y de quien las haya escondido).
  copiaCerca() {
    this.prepara();
    for (const g of this.groups.values()) {
      const c = g.cerca;
      if (!c || (!c.n && !c.mesh.count)) continue;
      const A = g.mesh.geometry.attributes, B = c.mesh.geometry.attributes;
      let n = 0;
      for (let k = 0; k < c.n; k++) {
        const s = c.de[k];
        if (s.g !== g) continue;
        g.mesh.getMatrixAt(s.i, this.lm);
        c.mesh.setMatrixAt(n, this.lm);
        s.lugar = n;
        g.mesh.getColorAt(s.i, this.color);
        c.mesh.setColorAt(n, this.color);
        B.brake.setXYZW(n, A.brake.getX(s.i), A.brake.getY(s.i), A.brake.getZ(s.i), 1 + 0.4 * (s.pie || 0));
        B.dent.setXYZW(n++, A.dent.getX(s.i), A.dent.getY(s.i), A.dent.getZ(s.i), A.dent.getW(s.i));
      }
      c.n = 0;
      c.mesh.count = n;
      c.mesh.visible = n > 0;
      for (const a of [c.mesh.instanceMatrix, c.mesh.instanceColor, B.brake, B.dent]) a.needsUpdate = true;
    }
  }
  // choques.js puso su copia en el lugar de esta: se saca también la de cerca.
  oculta(s) {
    const c = s.g?.cerca;
    if (!c || !s.fina || !(s.lugar < c.mesh.count)) return;
    c.mesh.setMatrixAt(s.lugar, hidden);
    c.mesh.instanceMatrix.needsUpdate = true;
  }
  // Un golpe a v m/s en el auto (o en el remolque): (side, ahead) del centro, hacia dónde lo hunde (ds, da).
  dent(slot, side, ahead, v, ds, da, tail = false) {
    const s = tail ? slot?.tail : slot,
      a = s?.g?.mesh.geometry.attributes.dent;
    if (!a) return;
    // La trompa va hacia -z.
    const next = addDent([a.getX(s.i), a.getY(s.i), a.getZ(s.i), a.getW(s.i)], side, -ahead, v, Math.atan2(-da, ds));
    a.setXYZW(s.i, ...next);
    a.needsUpdate = true;
  }
  // La barra de un patrullero en su pose de `set` (llega antes: se guarda para después de armar la matriz).
  beacon(c, clock) {
    if (!c.slot?.g) return;
    (this.bars ||= []).push({ slot: c.slot, on: !!c.hunt, barra: (MOVILES[c.movil] || MOVILES.corolla).barra, clock, id: c.id });
  }
  // Le hace luces en este cuadro (como beacon: antes de set).
  guino(c) {
    if (c.slot?.g && this.guinan.length < 6) this.guinan.push(c);
  }
  // Luz de freno de una instancia (atributo `brake` de su pieza).
  lit(s, brake, giro = 0) {
    const v = giroEnFreno(brake, giro);
    if (s.g.brake && v !== s.luces) {
      s.luces = v;
      s.brake = brake;
      s.g.brake.setX(s.i, v);
      s.g.lit = true;
    }
  }
  remove(slot) {
    if (!slot?.g) return;
    for (const s of [slot, slot.tail]) {
      if (!s?.g) continue;
      s.g.mesh.setMatrixAt(s.i, hidden);
      if (s.g.brake && s.luces !== RUNNING) {
        s.g.brake.setX(s.i, RUNNING);
        s.g.lit = true;
      }
      if (s.g.brake?.itemSize === 4) s.g.brake.setXYZW(s.i, RUNNING, 0, 0, 1);
      s.px = undefined;
      s.g.free.push(s.i);
      s.g.dirty = true;
      s.g = null;
    }
  }
  flush(clock = 0) {
    // El tambor del hormigonero, a 4 vueltas por minuto, que es como viaja cargado.
    TAMBOR.value = (clock * 0.42) % (2 * Math.PI);
    this.copiaCerca();
    // Las barras: apagadas patrullando; persiguiendo, tres destellos de cada lado, alternados.
    if (this.bars?.length || this.beaconUsed) {
      let n = 0;
      for (const b of this.bars || []) {
        if (n > 22 || !b.slot.g) continue;
        b.slot.g.mesh.getMatrixAt(b.slot.i, this.lm);
        const f = (b.clock * 1.9 + b.id * 0.31) % 1;
        for (const k of [0, 1]) {
          const lit = b.on && f >= k * 0.5 && f < k * 0.5 + 0.5 && (f * 12) % 1 < 0.6;
          this.mt.makeTranslation(k ? 0.27 : -0.27, ...b.barra).premultiply(this.lm);
          this.beacons.setMatrixAt(n, this.mt);
          const s = lit ? 9 : 0.12;
          this.beacons.setColorAt(n++, k ? this.color.setRGB(s, 0.05 * s, 0.04 * s) : this.color.setRGB(0.05 * s, 0.18 * s, 1.2 * s));
        }
      }
      for (let i = n; i < this.beaconUsed; i++) this.beacons.setMatrixAt(i, hidden);
      this.beaconUsed = n;
      this.beacons.instanceMatrix.needsUpdate = this.beacons.instanceColor.needsUpdate = true;
      this.bars = [];
    }
    if (this.guinan.length || this.altas.visible) {
      let n = 0;
      for (const c of this.guinan) {
        if (!c.slot?.g) continue;
        c.slot.g.mesh.getMatrixAt(c.slot.i, this.lm);
        for (const k of [-1, 1]) this.altas.setMatrixAt(n++, this.mt.makeTranslation(k * (c.shape.W - 0.3), c.kind === "semi" || c.kind === "acoplado" || c.kind === "truck" || c.kind === "bus" ? 0.85 : 0.66, -c.shape.A - 0.01).premultiply(this.lm));
      }
      this.altas.count = n;
      this.altas.visible = n > 0;
      this.altas.instanceMatrix.needsUpdate = true;
      this.guinan.length = 0;
    }
    for (const g of this.groups.values()) {
      if (g.dirty) {
        g.dirty = false;
        g.mesh.instanceMatrix.needsUpdate = true;
      }
      // Luces de freno: se sube el atributo sólo si alguna cambió.
      if (g.lit) {
        g.lit = false;
        g.brake.needsUpdate = true;
      }
    }
  }
  dispose() {
    this.root.remove(this.beacons);
    this.beacons.geometry.dispose();
    this.beacons.dispose();
    this.root.remove(this.altas);
    this.altas.geometry.dispose();
    this.altas.dispose();
    for (const g of this.groups.values()) {
      this.root.remove(g.mesh);
      g.mesh.geometry.dispose();
      g.mesh.dispose();
      if (g.cerca) this.root.remove(g.cerca.mesh), g.cerca.mesh.geometry.dispose(), g.cerca.mesh.dispose();
    }
    this.groups.clear();
  }
}
